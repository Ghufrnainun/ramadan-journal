import { describe, expect, it } from 'vitest';
import {
  createSeasonService, reconcileSeason, seasonForDay, seasonDay, type SeasonBoundary,
} from './index';

const checked = '2026-02-01T00:00:00Z';
const boundary = (day: string, status: 'estimated' | 'confirmed', source: string): SeasonBoundary =>
  ({ day, status, source, reviewedAt: checked });

const estimate = { id: 'ri-1447', region: 'ID', revision: 1,
  start: boundary('2026-02-18', 'estimated', 'AlAdhan'), end: boundary('2026-03-19', 'estimated', 'AlAdhan') };

describe('regional seasons', () => {
  it('changes a start and end independently, rejects stale updates and preserves confirmed boundaries', () => {
    const original = reconcileSeason(null, estimate, 'Synthetic authority');
    expect(original).toMatchObject({ start: '2026-02-18', end: '2026-03-19', status: 'estimated' });
    const revised = reconcileSeason(original, {
      ...estimate, revision: 2,
      start: boundary('2026-02-19', 'confirmed', 'Synthetic authority'),
    }, 'Synthetic authority');
    expect(revised).toMatchObject({ start: '2026-02-19', end: '2026-03-19', startStatus: 'confirmed', endStatus: 'estimated' });
    expect(reconcileSeason(revised, estimate, 'Synthetic authority')).toBe(revised);
    const final = reconcileSeason(revised, {
      ...estimate, revision: 3, end: boundary('2026-03-20', 'confirmed', 'Synthetic authority'),
    }, 'Synthetic authority');
    expect(final).toMatchObject({ start: '2026-02-19', end: '2026-03-20', status: 'confirmed', revision: 3 });
    expect(original?.start).toBe('2026-02-18');
  });

  it('keeps a confirmed start even when a forecast has a later profile revision', async () => {
    const data = Array.from({ length: 29 }, (_, index) => ({
      gregorian: { date: new Date(Date.UTC(2026, 1, 19 + index)).toISOString().slice(0, 10).split('-').reverse().join('-') },
      hijri: { month: { number: 9 }, year: '1447', day: String(index + 1) },
    }));
    const result = await createSeasonService({
      profiles: [{ region: 'ID', authority: 'Test', evidence: 'synthetic', revision: 5 }],
      regionalRevisions: [{ ...estimate, id: 'id-1447', revision: 2, start: boundary('2026-02-18', 'confirmed', 'Test'), end: null }],
      fetch: async () => Response.json({ code: 200, data }),
    }).load('ID', 1447);
    expect(result).toMatchObject({ status: 'available', season: { start: '2026-02-18', startStatus: 'confirmed' } });
  });

  it('never promotes an estimate or another authority to regional confirmation', () => {
    const season = reconcileSeason(null, {
      ...estimate, start: boundary('2026-02-18', 'confirmed', 'AlAdhan'),
    }, 'Synthetic authority');
    expect(season).toBeNull();
    const unknown = reconcileSeason(null, { ...estimate, end: null }, 'Synthetic authority');
    expect(unknown).toMatchObject({ end: null, endStatus: null, status: 'estimated' });
  });

  it.each([['2026-03-19', 29], ['2026-03-20', 30]])('derives Tarawih, the last nights, Eid and archive for %s', (end, count) => {
    const season = reconcileSeason(null, { ...estimate, start: boundary('2026-02-19', 'confirmed', 'Synthetic authority'), end: boundary(end, 'confirmed', 'Synthetic authority') }, 'Synthetic authority');
    if (!season) throw new Error('Expected a season');
    expect(seasonDay(season, '2026-02-18', false)).toMatchObject({ phase: 'before', night: null });
    expect(seasonDay(season, '2026-02-18', true)).toMatchObject({ phase: 'before', night: 1, firstTarawih: true });
    expect(seasonDay(season, '2026-03-10', true)).toMatchObject({ phase: 'during', fastingDay: 20, night: 21, lastTenNights: true });
    expect(seasonDay(season, end, false)).toMatchObject({ phase: 'during', fastingDay: count, canFinalize: false });
    expect(seasonDay(season, end, true)).toMatchObject({ phase: 'during', night: null, canFinalize: true });
    expect(seasonDay(season, count === 29 ? '2026-03-20' : '2026-03-21', false)).toMatchObject({ phase: 'eid', canFinalize: true });
    expect(seasonDay(season, '2026-04-01', false)).toMatchObject({ phase: 'archived' });
  });

  it('preserves separate regions, archives and the next year', () => {
    const season = reconcileSeason(null, estimate);
    const next = reconcileSeason(null, { ...estimate, id: 'ri-1448', start: boundary('2027-02-08', 'estimated', 'Synthetic'), end: boundary('2027-03-09', 'estimated', 'Synthetic') });
    const foreign = reconcileSeason(null, { ...estimate, id: 'gb-1447', region: 'GB' });
    if (!season || !next || !foreign) throw new Error('Expected seasons');
    expect(seasonForDay([foreign, season, next], 'GB', '2026-03-01')?.id).toBe('gb-1447');
    expect(seasonForDay([foreign, season, next], 'ID', '2026-03-01')?.id).toBe('ri-1447');
    expect(seasonForDay([foreign, season, next], 'ID', '2027-01-01')?.id).toBe('ri-1448');
  });

  it('holds an unapproved region and loads only the calendar estimate of an enabled region', async () => {
    const dates = Array.from({ length: 29 }, (_, index) => {
      const date = new Date(Date.UTC(2026, 1, 19 + index)).toISOString().slice(0, 10).split('-').reverse().join('-');
      return { gregorian: { date }, hijri: { day: String(index + 1), month: { number: 9 }, year: '1447' } };
    });
    const service = createSeasonService({
      profiles: [{ region: 'ID', authority: 'Synthetic authority', revision: 1, evidence: 'Synthetic' }],
      fetch: async () => new Response(JSON.stringify({ code: 200, data: dates })),
      now: () => new Date(checked),
    });
    expect(await service.load('GB', 1447)).toEqual({ status: 'held', reason: 'region-unapproved' });
    expect(await service.load('ID', 1447)).toMatchObject({ status: 'available', season: {
      start: '2026-02-19', end: '2026-03-19', status: 'estimated', source: 'AlAdhan',
    } });
  });
});

it('keeps a confirmed start when the forecast end would yield a 28-day season', () => {
  const previous = reconcileSeason(null, {
    ...estimate, end: boundary('2026-03-18', 'estimated', 'AlAdhan'),
  }, 'Synthetic authority');
  const updated = reconcileSeason(previous, {
    ...estimate, revision: 2, end: null,
    start: { ...boundary('2026-02-19', 'confirmed', 'Synthetic authority'), reviewedAt: '2026-01-31T00:00:00Z' },
  }, 'Synthetic authority');
  expect(updated).toMatchObject({ start: '2026-02-19', startStatus: 'confirmed', end: null, status: 'estimated' });
});

it('does not select either authority when two active profiles claim the same region', async () => {
  const profile = { region: 'ID', authority: 'Synthetic authority', evidence: 'synthetic', revision: 2 };
  const service = createSeasonService({
    profiles: [profile, { ...profile, authority: 'Another authority' }],
    regionalRevisions: [{ ...estimate, id: 'id-1447', revision: 2,
      start: boundary('2026-02-19', 'confirmed', profile.authority), end: boundary('2026-03-20', 'confirmed', profile.authority),
    }],
    fetch: async () => { throw new Error('Ambiguous regions must contact no vendor'); },
  });
  expect(await service.load('ID', 1447)).toEqual({ status: 'held', reason: 'region-unapproved' });
});

it('drops a cancelled calendar response even when the transport completes anyway', async () => {
  const data = Array.from({ length: 29 }, (_, index) => ({
    gregorian: { date: new Date(Date.UTC(2026, 1, 19 + index)).toISOString().slice(0, 10).split('-').reverse().join('-') },
    hijri: { month: { number: 9 }, year: '1447', day: String(index + 1) },
  }));
  const request = new AbortController();
  const service = createSeasonService({
    profiles: [{ region: 'ID', authority: 'Test', evidence: 'synthetic', revision: 1 }],
    fetch: async () => {
      request.abort();
      return Response.json({ code: 200, data });
    },
  });
  expect(await service.load('ID', 1447, request.signal)).toEqual({ status: 'unavailable', reason: 'cancelled' });
});
