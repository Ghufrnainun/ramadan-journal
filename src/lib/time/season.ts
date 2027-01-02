import { requestDeadline } from './request';
import { dayDistance, gregorianFromDmy, isLocalDay, shiftLocalDay } from './date';

type BoundaryStatus = 'estimated' | 'confirmed';

export interface SeasonBoundary {
  day: string;
  status: BoundaryStatus;
  source: string;
  reviewedAt: string;
}

export interface SeasonRevision {
  id: string;
  region: string;
  revision: number;
  start: SeasonBoundary;
  end: SeasonBoundary | null;
}

export interface Season {
  id: string;
  region: string;
  revision: number;
  start: string;
  end: string | null;
  startStatus: BoundaryStatus;
  endStatus: BoundaryStatus | null;
  status: BoundaryStatus;
  source: string;
  reviewedAt: string;
  boundaries: { start: SeasonBoundary; end: SeasonBoundary | null };
}

function validBoundary(boundary: SeasonBoundary, authority?: string) {
  return isLocalDay(boundary.day) && Boolean(boundary.source.trim()) &&
    Number.isFinite(Date.parse(boundary.reviewedAt)) &&
    (boundary.status === 'estimated' || (boundary.status === 'confirmed' && boundary.source === authority));
}

function updatedBoundary(previous: SeasonBoundary | null, next: SeasonBoundary | null) {
  if (!next || (previous?.status === 'confirmed' && next.status !== 'confirmed')) return previous;
  if (previous?.status === next.status && Date.parse(next.reviewedAt) < Date.parse(previous.reviewedAt)) return previous;
  return next;
}

export function reconcileSeason(previous: Season | null, update: SeasonRevision, authority?: string): Season | null {
  if (
    !update.id || !update.region || !Number.isSafeInteger(update.revision) || update.revision < 1 ||
    (previous && (previous.id !== update.id || previous.region !== update.region || previous.revision >= update.revision)) ||
    !validBoundary(update.start, authority) || (update.end && !validBoundary(update.end, authority))
  ) return previous;
  const start = updatedBoundary(previous?.boundaries.start ?? null, update.start);
  let end = updatedBoundary(previous?.boundaries.end ?? null, update.end);
  if (!start) return previous;
  if (end && ![29, 30].includes(dayDistance(start.day, end.day) + 1)) {
    if (start.status !== 'confirmed' || end.status === 'confirmed') return previous;
    end = null;
  }
  const source = [...new Set([start.source, end?.source].filter(Boolean))].join(' / ');
  const reviewedAt = end && Date.parse(end.reviewedAt) > Date.parse(start.reviewedAt) ? end.reviewedAt : start.reviewedAt;
  return {
    id: update.id, region: update.region, revision: update.revision, start: start.day, end: end?.day ?? null,
    startStatus: start.status, endStatus: end?.status ?? null,
    status: start.status === 'confirmed' && end?.status === 'confirmed' ? 'confirmed' : 'estimated',
    source, reviewedAt, boundaries: { start: { ...start }, end: end && { ...end } },
  };
}

export function latestSeasons(seasons: readonly Season[]) {
  const byId = new Map<string, Season>();
  for (const season of seasons) {
    if ((byId.get(season.id)?.revision ?? 0) < season.revision) byId.set(season.id, season);
  }
  return [...byId.values()].sort((left, right) => left.start.localeCompare(right.start));
}

export function seasonForDay(seasons: readonly Season[], region: string, day: string) {
  if (!isLocalDay(day)) return null;
  const sorted = latestSeasons(seasons.filter(season => season.region === region));
  return sorted.find((season) => season.start <= day && day <= (season.end ? shiftLocalDay(season.end, 1) : shiftLocalDay(season.start, 29))) ??
    sorted.find((season) => season.start > day) ?? sorted[sorted.length - 1] ?? null;
}

export function seasonDay(season: Season, day: string, afterMaghrib = false) {
  if (!isLocalDay(day)) return null;
  const ordinal = dayDistance(season.start, day) + 1;
  const finalDay = season.end ?? shiftLocalDay(season.start, 29);
  const isEid = season.end !== null && day === shiftLocalDay(season.end, 1);
  const phase = ordinal < 1 ? 'before' : day <= finalDay ? 'during' : isEid ? 'eid' : 'archived';
  const nightDay = afterMaghrib ? shiftLocalDay(day, 1) : day;
  const nightOrdinal = dayDistance(season.start, nightDay) + 1;
  const night = nightOrdinal > 0 && nightDay <= finalDay ? nightOrdinal : null;
  return {
    phase, fastingDay: phase === 'during' ? ordinal : null, night,
    firstTarawih: night === 1, lastTenNights: night !== null && night >= 21,
    canFinalize: season.status === 'confirmed' && (day > finalDay || (day === finalDay && afterMaghrib)),
  };
}

interface SeasonRegion {
  region: string;
  authority: string;
  revision: number;
  evidence: string;
}
type SeasonResult = { status: 'available'; season: Season } |
  { status: 'held'; reason: 'region-unapproved' } |
  { status: 'unavailable'; reason: 'invalid-input' | 'invalid-response' | 'request-failed' | 'cancelled' };

export function createSeasonService({
  profiles = [], fetch: fetcher = globalThis.fetch, now = () => new Date(),
  regionalRevisions = [],
}: {
  profiles?: readonly SeasonRegion[];
  fetch?: typeof fetch;
  now?: () => Date;
  regionalRevisions?: readonly SeasonRevision[];
} = {}) {
  return {
    async load(region: string, year: number, signal?: AbortSignal): Promise<SeasonResult> {
      if (signal?.aborted) return { status: 'unavailable', reason: 'cancelled' };
      if (!Number.isInteger(year) || year < 1 || year > 9_999) return { status: 'unavailable', reason: 'invalid-input' };
      const approved = profiles.filter((item) => item.region === region && item.authority.trim() && item.evidence.trim());
      if (approved.length !== 1) return { status: 'held', reason: 'region-unapproved' };
      const [profile] = approved;
      const id = `${region.toLowerCase()}-${year}`;
      const upstream = regionalRevisions.filter((update) => update.id === id && update.region === region)
        .sort((left, right) => left.revision - right.revision);
      const applyRevisions = (initial: Season | null) =>
        upstream.reduce((season, update) => reconcileSeason(season, update, profile.authority), initial);
      const authoritative = applyRevisions(null);
      if (authoritative?.status === 'confirmed') return { status: 'available', season: authoritative };
      const unavailable = (reason: 'invalid-response' | 'request-failed'): SeasonResult =>
        signal?.aborted ? { status: 'unavailable', reason: 'cancelled' } :
          authoritative ? { status: 'available', season: authoritative } : { status: 'unavailable', reason };
      const deadline = requestDeadline(signal);
      try {
        const response = await deadline.wait(fetcher(`https://api.aladhan.com/v1/hToGCalendar/9/${year}`, { method: 'GET', cache: 'no-store', signal: deadline.signal }));
        if (deadline.signal.aborted || !response?.ok) return unavailable('request-failed');
        const payload = await deadline.wait(response.json());
        if (deadline.signal.aborted) return unavailable('request-failed');
        const days: unknown[] = payload?.data;
        if (payload?.code !== 200 || !Array.isArray(days) || ![29, 30].includes(days.length)) return unavailable('invalid-response');
        const parsed = days.map((value, index) => {
          const row = value as { gregorian?: { date?: unknown }; hijri?: { month?: { number?: number }; year?: string; day?: string } } | null;
          return row?.hijri?.month?.number === 9 && row.hijri.year === String(year) && row.hijri.day === String(index + 1)
            ? gregorianFromDmy(row.gregorian?.date) : null;
        });
        const first = parsed[0];
        if (!first || parsed.some((day, index) => shiftLocalDay(first, index) !== day)) return unavailable('invalid-response');
        const estimate = (day: string): SeasonBoundary => ({ day, status: 'estimated', source: 'AlAdhan', reviewedAt: now().toISOString() });
        const season = applyRevisions(reconcileSeason(null, {
          id, region, revision: profile.revision,
          start: authoritative?.startStatus === 'confirmed' ? authoritative.boundaries.start : estimate(first),
          end: authoritative?.endStatus === 'confirmed' ? authoritative.boundaries.end : estimate(parsed[parsed.length - 1]!),
        }, profile.authority));
        return season ? { status: 'available', season } : unavailable('invalid-response');
      } catch {
        return unavailable('request-failed');
      } finally {
        deadline.close();
      }
    },
  };
}
