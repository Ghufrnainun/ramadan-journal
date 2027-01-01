import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createJourney } from '@/lib/journey';
import { loadSession } from '@/lib/journey/session';
import { createPrivateStore } from '@/lib/private';
import { reconcileSeason, type Season, type SeasonBoundary } from '@/lib/time';

const authority = 'Synthetic regional authority';

function boundary(day: string, status: SeasonBoundary['status'], source: string, reviewedAt: string): SeasonBoundary {
  return { day, status, source, reviewedAt };
}

function confirmedSeason(id: string, start: string, estimatedEnd: string, confirmedEnd: string,
  initialStart = start): Season {
  const revision1 = {
    id,
    region: 'ID',
    revision: 1,
    start: boundary(initialStart, 'estimated', 'Synthetic calendar', '2026-01-01T00:00:00Z'),
    end: boundary(estimatedEnd, 'estimated', 'Synthetic calendar', '2026-01-01T00:00:00Z'),
  };
  let season = reconcileSeason(null, revision1, authority);
  if (!season) throw new Error('Initial synthetic season should reconcile');
  season = reconcileSeason(season, {
    ...revision1,
    revision: 2,
    end: boundary(confirmedEnd, 'estimated', 'Synthetic calendar update', '2026-01-02T00:00:00Z'),
  }, authority);
  if (!season) throw new Error('Revised synthetic season should reconcile');
  season = reconcileSeason(season, {
    ...revision1,
    revision: 3,
    start: boundary(start, 'confirmed', authority, '2026-01-03T00:00:00Z'),
    end: boundary(confirmedEnd, 'estimated', 'Synthetic calendar update', '2026-01-03T00:00:00Z'),
  }, authority);
  if (!season) throw new Error('Confirmed-start synthetic season should reconcile');
  season = reconcileSeason(season, {
    ...revision1,
    revision: 4,
    start: boundary(start, 'confirmed', authority, '2026-01-03T00:00:00Z'),
    end: boundary(confirmedEnd, 'confirmed', authority, '2026-01-04T00:00:00Z'),
  }, authority);
  if (!season) throw new Error('Confirmed synthetic season should reconcile');
  return season;
}

function setup(databaseName: string) {
  const store = createPrivateStore({ owner: { kind: 'guest' }, databaseName });
  return { store, journey: createJourney(store) };
}

const seasonOne = confirmedSeason('id-1447', '2026-02-19', '2026-03-18', '2026-03-19', '2026-02-18');
const seasonTwo = confirmedSeason('id-1448', '2027-02-08', '2027-03-08', '2027-03-09');

describe('season archive acceptance', () => {
  it('keeps an old date after an estimated season end is revised and confirmed', async () => {
    const { store, journey } = setup('acceptance-season-correction');
    await store.put('city', '1642911');
    await journey.save({ date: '2026-02-18', zone: 'Asia/Jakarta', seasonId: seasonOne.id }, 'subuh', true);

    const beforeStart = await loadSession(store, journey, new Date('2026-02-18T17:00:00Z'), '2026-02-18', [seasonOne]);
    const firstSeasonDay = await loadSession(store, journey, new Date('2026-02-18T17:00:00Z'), '2026-02-19', [seasonOne]);
    const recap = await journey.recap(seasonOne);

    expect(seasonOne).toMatchObject({ start: '2026-02-19', end: '2026-03-19', status: 'confirmed', revision: 4 });
    expect(beforeStart.day).toMatchObject({ date: '2026-02-18', seasonId: null });
    expect(beforeStart.entries).toMatchObject({ subuh: true });
    expect(firstSeasonDay.day).toMatchObject({ date: '2026-02-19', seasonId: seasonOne.id });
    expect(firstSeasonDay.entries).toEqual({});
    expect(firstSeasonDay.history).toContain('2026-02-18');
    expect(recap).toMatchObject({ days: 29, prayers: 0 });
  });

  it('counts each confirmed 29-day or 30-day season using only its own records and goals', async () => {
    const { store, journey } = setup('acceptance-season-counts');
    await store.put('city', '1642911');
    const one = { date: '2026-02-19', zone: 'Asia/Jakarta', seasonId: seasonOne.id };
    const oneNext = { ...one, date: '2026-02-20' };
    const two = { date: '2027-02-08', zone: 'Asia/Jakarta', seasonId: seasonTwo.id };

    await journey.save(one, 'fasting', { state: 'completed' });
    await journey.save(oneNext, 'fasting', { state: 'ongoing' });
    await journey.save({ ...one, date: '2026-02-21' }, 'fasting', { state: 'not-fasting' });
    await journey.save(one, 'subuh', true);
    await journey.save(oneNext, 'maghrib', true);
    await journey.save(one, 'tarawih', true);
    await journey.save(one, 'tadarus', true);
    await journey.save(oneNext, 'tadarus', true);
    await journey.save(one, 'charity', true);
    await journey.save(one, 'journal', { text: 'Synthetic journal for season one' });
    await journey.setGoal(one, 'mapped-one', { title: 'Mapped goal', target: 10, paused: false });
    await journey.setGoal({ ...one, seasonId: null }, 'unmapped', { title: 'Unmapped old target', target: 4, paused: false });

    await journey.save(two, 'fasting', { state: 'completed' });
    await journey.save(two, 'zuhur', true);
    await journey.setGoal(two, 'mapped-two', { title: 'Second season goal', target: 5, paused: false });

    expect(await journey.recap(seasonOne)).toEqual({
      days: 29, completed: 1, ongoing: 1, notFasting: 1,
      prayers: 2, tarawih: 1, tadarus: 2, charity: 1, journals: 1, goals: 1,
    });
    expect(await journey.recap(seasonTwo)).toEqual({
      days: 30, completed: 1, ongoing: 0, notFasting: 0,
      prayers: 1, tarawih: 0, tadarus: 0, charity: 0, journals: 0, goals: 1,
    });
    expect(await journey.goals(null)).toMatchObject([{ id: 'unmapped', target: 4 }]);
    await expect(loadSession(store, journey, new Date('2027-02-08T12:00:00Z'), '2027-02-08', [seasonOne, seasonTwo]))
      .resolves.toMatchObject({ day: { seasonId: seasonTwo.id }, entries: { fasting: { state: 'completed' } } });
  });

  it('keeps an empty day understandable and exports private journal text only in the private archive', async () => {
    const { store, journey } = setup('acceptance-season-privacy');
    await store.put('city', '1642911');
    const empty = await loadSession(store, journey, new Date('2026-03-01T04:00:00Z'), '2026-03-01', [seasonOne, seasonTwo]);
    await journey.save({ date: '2026-02-19', zone: 'Asia/Jakarta', seasonId: seasonOne.id }, 'journal', {
      text: 'Synthetic private journal text', mood: 'private mood',
    });
    const recap = await journey.recap(seasonOne);
    const archive = await store.export();

    expect(empty.day.seasonId).toBe(seasonOne.id);
    expect(empty.entries).toEqual({});
    expect(JSON.stringify(recap)).not.toContain('Synthetic private journal text');
    expect(JSON.stringify(recap)).not.toContain('private mood');
    expect(archive.records).toEqual(expect.arrayContaining([
      expect.objectContaining({ value: expect.objectContaining({ data: {
        text: 'Synthetic private journal text', mood: 'private mood',
      } }) }),
    ]));
  });
});
