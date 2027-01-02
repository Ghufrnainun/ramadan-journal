import { describe, expect, it, vi } from 'vitest';
import {
  cityLocalDay, createCityIndex, defaultCityIndex, createScheduleSelection, createScheduleService,
  nextScheduleEvent, type City, type ScheduleProfile,
} from './index';

const city: City = {
  id: '101', name: 'Test City', region: 'Test Province', country: 'ID',
  zone: 'Asia/Jakarta', latitude: -6, longitude: 108,
};
const eqProfile: ScheduleProfile = {
  cityId: city.id, zone: city.zone, source: 'equran', revision: 'tests-1', evidence: 'Synthetic',
  province: city.region, district: 'Kota Test City', cacheMaxAgeMs: 86_400_000,
};
const day = '2026-02-19';
const now = new Date('2026-02-19T10:59:50Z');
const times = { imsak: '04:20', subuh: '04:30', dzuhur: '12:00', ashar: '15:00', maghrib: '18:00', isya: '19:00' };

function eqResponse(row = {}, data = {}, headers?: HeadersInit) {
  return new Response(JSON.stringify({
    code: 200, data: {
      provinsi: city.region, kabkota: 'Kota Test City', bulan: 2, tahun: 2026,
      jadwal: [{ tanggal: 19, tanggal_lengkap: day, ...times, ...row }],
      ...data,
    },
  }), { headers });
}

function localTestIndex() {
  const row = (id: number, name: string, region: string, country: string, zone: string) =>
    [id, name, name, '', -6, 108, 'P', 'PPL', country, '', region, '', '', '', 100, '', '', zone, '2026-01-01'].join('\t');
  return createCityIndex([
    row(201, 'Springfield', 'Oregon', 'US', 'America/Los_Angeles'),
    row(202, 'Springfield', 'Illinois', 'US', 'America/Chicago'),
    row(203, 'Jayapura', 'Papua', 'ID', 'Asia/Jayapura'),
    row(204, 'London', 'England', 'GB', 'Europe/London'),
    row(205, 'London', 'Ontario', 'CA', 'America/Toronto'),
    row(206, 'Small City', 'Test', 'ID', 'Asia/Jakarta'),
    row(207, 'Broken', 'Test', 'ID', 'WIB'),
  ].join('\n'), 'synthetic');
}

describe('manual location and date', () => {
  it('returns named alternatives and explicit small cities without geolocation', () => {
    const index = localTestIndex();
    expect(index.search(' Springfield ').map((row) => row.region)).toEqual(['Oregon', 'Illinois']);
    expect(index.search('London', 'CA').map((row) => row.id)).toEqual(['205']);
    expect(index.get('203')).toMatchObject({ country: 'ID', zone: 'Asia/Jayapura' });
    expect(index.search('Small City')).toHaveLength(1);
    expect(index.search('')).toEqual([]);
    expect(index.search('unknown')).toEqual([]);
    expect(index.search('Broken')).toEqual([]);
    expect(index.credit).toMatchObject({ name: 'GeoNames', revision: 'synthetic', license: 'CC BY 4.0' });
    expect(defaultCityIndex.search('Semarang')).toHaveLength(1);
    expect(defaultCityIndex.search('Bandung').map(({ id }) => id)).toEqual(['1650357', '1650352']);
    expect(defaultCityIndex.search('Jayapura').map(({ id }) => id)).toEqual(['2082600', '1642655']);
  });

  it.each([
    ['Asia/Jakarta', '2026-02-18T17:00:00Z'], ['Asia/Makassar', '2026-02-18T16:00:00Z'],
    ['Asia/Jayapura', '2026-02-18T15:00:00Z'],
  ])('rolls over at local midnight in %s', (zone, instant) => {
    expect(cityLocalDay(new Date(instant), zone)).toBe(day);
    expect(cityLocalDay(new Date(Date.parse(instant) - 1), zone)).toBe('2026-02-18');
  });
});

describe('verified schedules', () => {
  it('holds a city without an approved profile without contacting a provider', async () => {
    const fetcher = vi.fn();
    expect(await createScheduleService({ fetch: fetcher }).load(city, day)).toMatchObject({
      status: 'held', reason: 'profile-unapproved',
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('loads an exact eQuran GET date and identifies its source and zone', async () => {
    const fetcher = vi.fn(async () => eqResponse());
    const result = await createScheduleService({ profiles: [eqProfile], fetch: fetcher, now: () => now }).load(city, day);
    expect(fetcher).toHaveBeenCalledWith(expect.stringContaining('kabkota=Kota+Test+City&bulan=2&tahun=2026'), expect.objectContaining({ method: 'GET' }));
    expect(result).toMatchObject({ status: 'available', saved: false, schedule: { cityId: city.id, day, zone: city.zone, source: 'equran' } });
  });

  it.each([
    [{ tanggal_lengkap: '2026-02-18' }, {}],
    [{ tanggal_lengkap: undefined }, {}],
    [{ subuh: '04:6' }, {}],
    [{ maghrib: '04:30' }, {}],
    [{ ashar: '02:22' }, {}],
    [{}, { kabkota: 'Kab. Test City' }],
    [{}, { bulan: 3 }],
  ])('rejects an incompatible eQuran response %# without fallback', async (row, data) => {
    const result = await createScheduleService({
      profiles: [eqProfile], fetch: async () => eqResponse(row, data), now: () => now,
    }).load(city, day);
    expect(result).toEqual({ status: 'unavailable', reason: 'invalid-response' });
  });

  it('uses tanggal_masehi and refuses a forecast or unknown status on the seasonal endpoint', async () => {
    const fetcher = vi.fn(async () => eqResponse({}, {
      masehi: '2026', perkiraan: false, status: 'definitif', mulai: day, selesai: '2026-03-19',
      imsakiyah: [{ tanggal: 1, tanggal_masehi: day, ...times }],
    }));
    const service = createScheduleService({ profiles: [{ ...eqProfile, endpoint: 'imsakiyah' }], fetch: fetcher });
    expect(await service.load(city, day)).toMatchObject({ status: 'available' });
    fetcher.mockImplementation(async () => eqResponse({}, {
      masehi: '2026', perkiraan: true, status: 'perkiraan',
      imsakiyah: [{ tanggal: 1, tanggal_masehi: day, ...times }],
    }));
    expect(await service.load(city, day)).toEqual({ status: 'unavailable', reason: 'invalid-response' });
  });

  it('shows countdown just before, at and after a boundary and requires tomorrow for overnight', async () => {
    const service = createScheduleService({
      profiles: [eqProfile], now: () => now,
      fetch: async () => eqResponse({}, { jadwal: [
        { tanggal: 19, tanggal_lengkap: day, ...times },
        { tanggal: 20, tanggal_lengkap: '2026-02-20', ...times, imsak: '04:05' },
      ] }),
    });
    const today = await service.load(city, day);
    const tomorrow = await service.load(city, '2026-02-20');
    if (today.status !== 'available' || tomorrow.status !== 'available') throw new Error('Expected verified schedules');
    const getNext = (instant: string, following = false) =>
      nextScheduleEvent(today.schedule, new Date(instant), following ? tomorrow.schedule : undefined);
    expect(getNext('2026-02-19T10:59:59Z')).toMatchObject({ event: 'maghrib', remainingMs: 1000 });
    expect(getNext('2026-02-19T11:00:00Z')).toMatchObject({ event: 'maghrib', remainingMs: 0 });
    expect(getNext('2026-02-19T11:00:01Z')).toMatchObject({ event: 'isya' });
    expect(getNext('2026-02-19T12:00:01Z')).toBeNull();
    expect(getNext('2026-02-19T12:00:01Z', true)).toMatchObject({ event: 'imsak', time: '04:05', day: '2026-02-20' });
    expect(getNext('2026-02-19T17:00:00Z', true)).toBeNull();
  });

  it('restores a fresh approved cache after restart and rejects expiry, revision and no-store', async () => {
    const cache = new Map<string, string>();
    const storage = { getItem: (key: string) => cache.get(key) ?? null, setItem: (key: string, value: string) => { cache.set(key, value); } };
    const fetcher = vi.fn(async () => eqResponse());
    const options = { profiles: [eqProfile], fetch: fetcher, now: () => now, storage };
    expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available', saved: false });
    fetcher.mockRejectedValue(new TypeError('offline'));
    expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available', saved: true });
    expect(await createScheduleService({ ...options, now: () => new Date(now.getTime() + 86_400_001) }).load(city, day)).toMatchObject({ status: 'unavailable' });
    expect(await createScheduleService({ ...options, profiles: [{ ...eqProfile, revision: 'tests-2' }] }).load(city, day)).toMatchObject({ status: 'unavailable' });
    cache.clear();
    fetcher.mockImplementation(async () => eqResponse({}, {}, { 'Cache-Control': 'private, no-store' }));
    expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available' });
    expect(cache.size).toBe(0);
  });

  it('ignores the old response when switching cities even if the transport ignores cancellation', async () => {
    let release: (value: Response) => void = () => { throw new Error('Expected a pending request'); };
    const fetcher = () => new Promise<Response>((resolve) => { release = resolve; });
    const selected = createScheduleSelection(createScheduleService({ profiles: [eqProfile], fetch: fetcher }));
    const previous = selected.select(city, day);
    await expect(selected.select({ ...city, id: '102' }, day)).resolves.toMatchObject({ status: 'held' });
    release(eqResponse());
    await expect(previous).resolves.toBeNull();
  });
});

function alFixture(city: City, day: string, offset: string, override: Record<string, string> = {}, meta = {}) {
  const [year, month, date] = day.split('-');
  const timings = {
    Imsak: '04:15', Fajr: '04:25', Dhuhr: '12:10', Asr: '15:10', Maghrib: '18:10', Isha: '19:40', ...override,
  };
  return new Response(JSON.stringify({
    code: 200,
    data: {
      date: { gregorian: { date: [date, month, year].join('-') } },
      timings: Object.fromEntries(Object.entries(timings).map(([key, time]) => [key, day + 'T' + time + ':00' + offset])),
      meta: { method: { id: 3 }, timezone: city.zone, latitude: city.latitude, longitude: city.longitude, ...meta },
    },
  }));
}

it('does not let a missing end in a past season capture the following year', async () => {
  const { seasonForDay, reconcileSeason } = await import('./season');
  const boundary = { source: 'Test', status: 'confirmed' as const, reviewedAt: '2026-01-01T00:00:00Z' };
  const old = reconcileSeason(null, { id: 'old', region: 'ID', revision: 1, start: { ...boundary, day: '2026-02-18' }, end: null }, 'Test')!;
  const next = reconcileSeason(null, { id: 'new', region: 'ID', revision: 1, start: { ...boundary, day: '2027-02-08' }, end: null }, 'Test')!;
  expect(seasonForDay([old, next], 'ID', '2027-02-09')?.id).toBe('new');
});

describe('regional calculation', () => {
  const london = { ...city, id: '301', name: 'London', region: 'England', country: 'GB', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };
  const profile: ScheduleProfile = { cityId: london.id, zone: london.zone, source: 'aladhan', method: 3, revision: 'tests-1', evidence: 'Synthetic' };

  it.each([
    ['2026-03-28', '+00:00', '2026-03-28T12:10:00Z'],
    ['2026-03-29', '+01:00', '2026-03-29T11:10:00Z'],
  ])('resolves London daytime in its actual DST offset on %s', async (date, offset, expected) => {
    const result = await createScheduleService({ profiles: [profile], fetch: async () => alFixture(london, date, offset) }).load(london, date);
    expect(result).toMatchObject({ status: 'available', schedule: { events: { dzuhur: { instant: Date.parse(expected) } } } });
  });

  it.each([
    ['+00:00', {}], ['+01:00', { timezone: 'UTC' }],
    ['+01:00', { method: { id: 2 } }], ['+01:00', { longitude: 2 }],
  ])('rejects an unverified London offset, zone, method or coordinate %#', async (offset, meta) => {
    const result = await createScheduleService({
      profiles: [profile], fetch: async () => alFixture(london, '2026-03-29', offset, {}, meta),
    }).load(london, '2026-03-29');
    expect(result).toEqual({ status: 'unavailable', reason: 'invalid-response' });
  });

  it('rejects identical Fajr and Maghrib at high latitude', async () => {
    const tromso = { ...london, id: '302', country: 'NO', zone: 'Europe/Oslo' };
    const date = '2026-06-21';
    const result = await createScheduleService({
      profiles: [{ ...profile, cityId: tromso.id, zone: tromso.zone }],
      fetch: async () => alFixture(tromso, date, '+02:00', { Fajr: '04:20', Maghrib: '04:20' }),
    }).load(tromso, date);
    expect(result).toEqual({ status: 'unavailable', reason: 'invalid-response' });
  });
});

it.each(['valid', 'invalid'] as const)('discards an older saved timetable after a %s no-store reply', async (condition) => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
  };
  const fetcher = vi.fn(async () => eqResponse());
  const options = { profiles: [eqProfile], fetch: fetcher, now: () => now, storage };
  await createScheduleService(options).load(city, day);

  fetcher.mockImplementation(async () => eqResponse(
    condition === 'valid' ? {} : { tanggal_lengkap: '2026-02-18' }, {}, { 'Cache-Control': 'private, no-store' },
  ));
  expect(await createScheduleService(options).load(city, day)).toMatchObject({
    status: condition === 'valid' ? 'available' : 'unavailable',
  });

  fetcher.mockRejectedValue(new TypeError('offline after restart'));
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'unavailable' });
});

it('does not reset the permitted cache age when the proxy reports an already-aged timetable', async () => {
  let cached: string | null = null;
  let clock = now.getTime();
  const storage = {
    getItem: () => cached,
    setItem: (_key: string, value: string) => { cached = value; },
    removeItem: () => { cached = null; },
  };
  const fetcher = vi.fn(async () => eqResponse({}, {}, { Age: '9' }));
  const options = { profiles: [{ ...eqProfile, cacheMaxAgeMs: 10_000 }], fetch: fetcher, now: () => new Date(clock), storage };
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available', saved: false });
  fetcher.mockRejectedValue(new TypeError('offline'));
  clock += 1_001;
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'unavailable' });
});

it('rejects inconsistent day ordinals from an otherwise matching seasonal timetable', async () => {
  const service = createScheduleService({
    profiles: [{ ...eqProfile, endpoint: 'imsakiyah' }],
    fetch: async () => eqResponse({}, {
      masehi: '2026', perkiraan: false, status: 'definitif', mulai: day, selesai: '2026-03-19',
      imsakiyah: [{ tanggal: 2, tanggal_masehi: day, ...times }],
    }),
  });
  expect(await service.load(city, day)).toEqual({ status: 'unavailable', reason: 'invalid-response' });
});

it('stops the dependent countdown at cache expiry on an already open page', async () => {
  const fetch = vi.fn(async () => eqResponse());
  const service = createScheduleService({ profiles: [{ ...eqProfile, cacheMaxAgeMs: 5000 }], now: () => now,
    storage: localStorage, fetch });
  await service.load(city, day);
  fetch.mockRejectedValue(new TypeError('offline'));
  const cached = await service.load(city, day);
  if (cached.status !== 'available' || !cached.saved) throw new Error('Expected a saved timetable');
  expect(nextScheduleEvent(cached.schedule, now)?.event).toBe('maghrib');
  expect(nextScheduleEvent(cached.schedule, new Date(now.getTime() + 5000))).toBeNull();
});

it('requires revalidation before reusing a timetable marked no-cache, even within profile TTL', async () => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
    removeItem: (key: string) => { saved.delete(key); },
  };
  const fetch = vi.fn(async () => eqResponse());
  const options = { profiles: [eqProfile], now: () => now, storage, fetch };
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available' });
  fetch.mockImplementation(async () => eqResponse({}, {}, { 'Cache-Control': 'no-cache' }));
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available', saved: false });
  fetch.mockRejectedValue(new TypeError('offline'));
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'unavailable' });
});

it('respects the shorter upstream max-age without forgetting its current Age', async () => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
  };
  let instant = now.getTime();
  const fetch = vi.fn(async () => eqResponse({}, {}, { 'Cache-Control': 'public, max-age=10', Age: '8' }));
  const options = { profiles: [eqProfile], now: () => new Date(instant), storage, fetch };
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available' });
  fetch.mockRejectedValue(new TypeError('offline'));
  instant += 1_999;
  const savedSchedule = await createScheduleService(options).load(city, day);
  expect(savedSchedule).toMatchObject({ status: 'available', saved: true, schedule: { expiresAt: now.getTime() + 2_000 } });
  instant += 1;
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'unavailable' });
});

it.each(['10', '11'])('invalidates an older timetable when the latest response has max-age=10 and Age %s', async age => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
    removeItem: (key: string) => { saved.delete(key); },
  };
  const fetch = vi.fn(async () => eqResponse());
  const options = { profiles: [eqProfile], now: () => now, storage, fetch };
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available' });
  expect(saved.size).toBe(1);

  fetch.mockImplementation(async () => eqResponse({}, {}, { 'Cache-Control': 'max-age=10', Age: age }));
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'available', saved: false });
  fetch.mockRejectedValue(new TypeError('offline'));
  expect(await createScheduleService(options).load(city, day)).toMatchObject({ status: 'unavailable' });
});
