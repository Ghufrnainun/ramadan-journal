import { requestDeadline } from './request';
import { cityLocalDay, clockInstant, dayDistance, explicitInstant, gregorianFromDmy, isIanaZone, isLocalDay, shiftLocalDay } from './date';
import type { City, CityId } from './cities';

const events = ['imsak', 'subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'] as const;
type EventName = typeof events[number];
const alAdhanKeys: Record<EventName, string> = {
  imsak: 'Imsak', subuh: 'Fajr', dzuhur: 'Dhuhr', ashar: 'Asr', maghrib: 'Maghrib', isya: 'Isha',
};

interface ProfileBase {
  cityId: CityId;
  zone: string;
  revision: string;
  evidence: string;
  cacheMaxAgeMs?: number;
}

export type ScheduleProfile = ProfileBase & (
  { source: 'equran'; province: string; district: string; endpoint?: 'shalat' | 'imsakiyah' } |
  { source: 'aladhan'; method: number }
);

interface ScheduleEvent {
  time: string;
  instant: number;
}

export interface Schedule {
  cityId: CityId;
  day: string;
  zone: string;
  source: ScheduleProfile['source'];
  method: string;
  revision: string;
  fetchedAt: number;
  expiresAt?: number;
  events: Partial<Record<EventName, ScheduleEvent>>;
}

type Unavailable = 'invalid-input' | 'invalid-response' | 'request-failed' | 'cancelled';
export type ScheduleResult = { status: 'available'; schedule: Schedule; saved: boolean } |
  { status: 'held'; reason: 'profile-unapproved' } |
  { status: 'unavailable'; reason: Unavailable };

export interface ScheduleService {
  load(city: City, day: string, signal?: AbortSignal): Promise<ScheduleResult>;
}

type ScheduleStorage = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function allowedProfile(city: City, profile: ScheduleProfile) {
  return profile.cityId === city.id && profile.zone === city.zone && profile.revision.trim() && profile.evidence.trim() &&
    (profile.source === 'equran'
      ? city.country === 'ID' && profile.province.trim() && profile.district.trim() &&
          ['Asia/Jakarta', 'Asia/Pontianak', 'Asia/Makassar', 'Asia/Jayapura'].includes(city.zone)
      : city.country !== 'ID' && Number.isInteger(profile.method) && profile.method >= 0 &&
          Number.isFinite(city.latitude) && Math.abs(city.latitude) <= 90 &&
          Number.isFinite(city.longitude) && Math.abs(city.longitude) <= 180);
}

function requestUrl(city: City, day: string, profile: ScheduleProfile) {
  const [year, month, date] = day.split('-');
  if (profile.source === 'equran') {
    const endpoint = profile.endpoint ?? 'shalat';
    const params = new URLSearchParams({ provinsi: profile.province, kabkota: profile.district });
    if (endpoint === 'shalat') {
      params.set('bulan', String(Number(month)));
      params.set('tahun', year);
    }
    return `https://equran.id/api/v2/${endpoint}?${params}`;
  }
  const params = new URLSearchParams({
    latitude: String(city.latitude), longitude: String(city.longitude), method: String(profile.method),
    iso8601: 'true', timezonestring: city.zone,
  });
  return `https://api.aladhan.com/v1/timings/${date}-${month}-${year}?${params}`;
}

function parseEvents(raw: Record<string, unknown>, profile: ScheduleProfile, day: string) {
  const parsed: Schedule['events'] = {};
  let last = Number.NEGATIVE_INFINITY;
  for (const event of events) {
    const value = raw[profile.source === 'equran' ? event : alAdhanKeys[event]];
    if ((value === undefined || value === null || value === '') && event === 'imsak') continue;
    if (typeof value !== 'string') return null;
    const instant = profile.source === 'equran' ? clockInstant(day, value, profile.zone) : explicitInstant(day, value, profile.zone);
    if (instant === null || instant <= last) return null;
    last = instant;
    parsed[event] = { time: profile.source === 'equran' ? value : value.slice(11, 16), instant };
  }
  return parsed;
}

function parseSchedule(body: unknown, city: City, profile: ScheduleProfile, day: string) {
  const payload = record(body);
  const data = record(payload?.data);
  if (payload?.code !== 200 || !data) return null;
  if (profile.source === 'equran') {
    if (data.provinsi !== profile.province || data.kabkota !== profile.district ||
      (data.timezone !== undefined && data.timezone !== city.zone)) return null;
    const [year, month, date] = day.split('-');
    const seasonal = profile.endpoint === 'imsakiyah';
    if (seasonal
      ? (data.perkiraan !== false || data.status === 'perkiraan' || !isLocalDay(data.mulai) || !isLocalDay(data.selesai) ||
        data.mulai > day || day > data.selesai || String(data.masehi) !== year)
      : (data.tahun !== Number(year) || data.bulan !== Number(month))) return null;
    const dayField = seasonal ? 'tanggal_masehi' : 'tanggal_lengkap';
    const rows = data[seasonal ? 'imsakiyah' : 'jadwal'];
    if (!Array.isArray(rows)) return null;
    const matches = rows.map(record).filter((row) => row?.[dayField] === day);
    const row = matches[0];
    if (matches.length !== 1 || !row || (row.timezone !== undefined && row.timezone !== city.zone) ||
      row.tanggal !== (seasonal ? dayDistance(data.mulai as string, day) + 1 : Number(date))) return null;
    return parseEvents(row, profile, day);
  }
  const meta = record(data.meta);
  const gregorian = record(record(data.date)?.gregorian);
  const timings = record(data.timings);
  if (!meta || !timings || gregorianFromDmy(gregorian?.date) !== day ||
    meta.timezone !== city.zone || record(meta.method)?.id !== profile.method ||
    typeof meta.latitude !== 'number' || Math.abs(city.latitude - meta.latitude) > 0.0001 ||
    typeof meta.longitude !== 'number' || Math.abs(city.longitude - meta.longitude) > 0.0001) return null;
  return parseEvents(timings, profile, day);
}

export function createScheduleService({
  profiles = [], storage, fetch: fetcher = globalThis.fetch, now = () => new Date(),
}: {
  profiles?: readonly ScheduleProfile[];
  storage?: ScheduleStorage;
  fetch?: typeof fetch;
  now?: () => Date;
} = {}): ScheduleService {
  const fail = (reason: Unavailable): ScheduleResult => ({ status: 'unavailable', reason });
  async function fetchSchedule({
    city, day, profile, method, url, cacheKey,
  }: {
    city: City; day: string; profile: ScheduleProfile; method: string; url: string; cacheKey: string;
  }, signal: AbortSignal): Promise<ScheduleResult> {
    const maxAge = profile.cacheMaxAgeMs ?? 0;
    const available = (body: unknown, fetchedAt: number, expiresAt?: number): ScheduleResult | null => {
      const parsed = parseSchedule(body, city, profile, day);
      if (!parsed || !Number.isFinite(fetchedAt)) return null;
      return { status: 'available', saved: expiresAt !== undefined, schedule: {
        cityId: city.id, day, zone: city.zone, source: profile.source, method,
        revision: profile.revision, fetchedAt, events: parsed,
        ...(expiresAt !== undefined ? { expiresAt } : {}),
      } };
    };
    let cacheAllowed = maxAge > 0;
    let cacheLifetime = maxAge;
    let ageMs = 0;
    const readSaved = (reason: Unavailable): ScheduleResult => {
      if (signal?.aborted) return fail('cancelled');
      if (storage && cacheAllowed) {
        try {
          const entry = JSON.parse(storage.getItem(cacheKey) ?? 'null');
          const checkedAt = now().getTime();
          const fetchedAt = entry?.fetchedAt;
          const storedExpiry = entry?.expiresAt;
          const expiresAt = Math.min(fetchedAt + maxAge, storedExpiry ?? Infinity);
          if (Number.isFinite(fetchedAt) && (storedExpiry === undefined || Number.isFinite(storedExpiry)) &&
            checkedAt >= fetchedAt && checkedAt < expiresAt) {
            const saved = available(entry.body, fetchedAt, expiresAt);
            if (saved) return saved;
          }
        } catch {
          // An unavailable or malformed local cache cannot make a schedule valid.
        }
      }
      return fail(reason);
    };
    let response: Response | null = null;
    let body: unknown;
    const deadline = requestDeadline(signal);
    try {
      response = await deadline.wait(fetcher(url, { method: 'GET', cache: 'no-store', signal: deadline.signal }));
      if (signal.aborted) return fail('cancelled');
      if (!response?.ok || deadline.signal.aborted) return readSaved('request-failed');
      const cacheControl = response.headers.get('cache-control') ?? '';
      for (const directive of cacheControl.matchAll(/(?:^|,)\s*max-age\s*=\s*"?(\d+)"?(?=\s*(?:,|$))/gi)) {
        cacheLifetime = Math.min(cacheLifetime, Number(directive[1]) * 1_000);
      }
      const ageHeader = response.headers.get('age') ?? '0';
      ageMs = /^\d+$/.test(ageHeader) ? Number(ageHeader) * 1_000 : 0;
      if (/(?:^|,)\s*(?:no-store|no-cache)(?=\s*(?:=|,|$))/i.test(cacheControl) || ageMs >= cacheLifetime) {
        cacheAllowed = false;
        try {
          if (storage?.removeItem) storage.removeItem(cacheKey);
          else if (storage?.getItem(cacheKey) != null) storage.setItem(cacheKey, 'null');
        } catch {
          // This request must still bypass storage even if invalidation fails.
        }
      }
      body = await deadline.wait(response.json());
      if (deadline.signal.aborted) return readSaved('request-failed');
    } catch {
      return readSaved(response && !deadline.signal.aborted ? 'invalid-response' : 'request-failed');
    } finally {
      deadline.close();
    }
    if (signal?.aborted) return fail('cancelled');
    const fetchedAt = now().getTime();
    const result = available(body, fetchedAt);
    if (!result) return readSaved('invalid-response');
    if (storage && cacheAllowed) {
      try {
        const expiresAt = fetchedAt - ageMs + cacheLifetime;
        storage.setItem(cacheKey, JSON.stringify({
          body: minimalCachePayload(body, profile, day), fetchedAt: fetchedAt - ageMs, expiresAt,
        }));
      } catch {
        // A failed cache write does not invalidate the verified network response.
      }
    }
    return result;
  }

  type Request = { controller: AbortController; result: Promise<ScheduleResult>; readers: number };
  const pending = new Map<string, Request>();
  return {
    async load(city, day, signal) {
      const cancelled = fail('cancelled');
      if (signal?.aborted) return cancelled;
      if (!isLocalDay(day) || !/^\d+$/.test(city.id) || !isIanaZone(city.zone)) return fail('invalid-input');
      const approved = profiles.filter((profile) => allowedProfile(city, profile));
      if (approved.length !== 1) return { status: 'held', reason: 'profile-unapproved' };
      const [profile] = approved;
      const method = profile.source === 'equran' ? 'equran:' + (profile.endpoint ?? 'shalat') : 'aladhan:' + profile.method;
      const url = requestUrl(city, day, profile);
      const cacheKey = 'tr.schedule.v1.' + JSON.stringify([city.id, city.zone, day, method, profile.revision, url]);
      const key = JSON.stringify([cacheKey, profile.cacheMaxAgeMs ?? 0]);
      let request = pending.get(key);
      if (!request) {
        const controller = new AbortController();
        const context = { city: { ...city }, day, profile: { ...profile }, method, url, cacheKey };
        const result = fetchSchedule(context, controller.signal).finally(() => {
          if (pending.get(key)?.controller === controller) pending.delete(key);
        });
        request = { controller, result, readers: 0 };
        pending.set(key, request);
      }
      const shared = request;
      shared.readers++;
      if (!signal) return shared.result;
      return new Promise<ScheduleResult>((resolve, reject) => {
        const cancel = () => {
          if (--shared.readers === 0) {
            if (pending.get(key) === shared) pending.delete(key);
            shared.controller.abort();
          }
          resolve(cancelled);
        };
        if (signal.aborted) {
          cancel();
          return;
        }
        signal.addEventListener('abort', cancel, { once: true });
        shared.result.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
      });
    },
  };
}

function minimalCachePayload(body: unknown, profile: ScheduleProfile, day: string) {
  if (profile.source !== 'equran') return body;
  const data = record(record(body)?.data)!;
  const listKey = profile.endpoint === 'imsakiyah' ? 'imsakiyah' : 'jadwal';
  const dayKey = profile.endpoint === 'imsakiyah' ? 'tanggal_masehi' : 'tanggal_lengkap';
  return { code: 200, data: { ...data, [listKey]: (data[listKey] as Record<string, unknown>[])
    .filter((row) => row?.[dayKey] === day) } };
}

export function createScheduleSelection(service: ScheduleService) {
  let active: AbortController | undefined;
  return {
    async select(city: City, day: string) {
      active?.abort();
      const request = new AbortController();
      active = request;
      const result = await service.load(city, day, request.signal);
      return active === request && !request.signal.aborted ? result : null;
    },
    cancel() {
      active?.abort();
      active = undefined;
    },
  };
}

export function expiredSchedule(schedule: Schedule, now: Date) {
  return schedule.expiresAt !== undefined &&
    (now.getTime() < schedule.fetchedAt || now.getTime() >= schedule.expiresAt);
}

export function nextScheduleEvent(today: Schedule, now: Date, tomorrow?: Schedule) {
  if (cityLocalDay(now, today.zone) !== today.day || expiredSchedule(today, now)) return null;
  const next = (schedule: Schedule) => {
    for (const event of events) {
      const item = schedule.events[event];
      if (item && item.instant >= now.getTime()) {
        return { ...item, event, day: schedule.day, remainingMs: item.instant - now.getTime() };
      }
    }
    return null;
  };
  const current = next(today);
  if (current || !tomorrow || expiredSchedule(tomorrow, now) || tomorrow.cityId !== today.cityId || tomorrow.zone !== today.zone ||
    tomorrow.method !== today.method || tomorrow.source !== today.source ||
    tomorrow.revision !== today.revision || tomorrow.day !== shiftLocalDay(today.day, 1)) return current;
  return next(tomorrow);
}

export const defaultScheduleService = createScheduleService();
