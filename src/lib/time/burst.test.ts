import { describe, expect, it, vi } from 'vitest';
import { createScheduleService, createSeasonService, defaultCityIndex, type ScheduleProfile } from './index';

const city = defaultCityIndex.get('1642911')!;
const profile: ScheduleProfile = { source: 'equran', cityId: city.id, zone: city.zone, province: 'Synthetic',
  district: 'Synthetic', evidence: 'local fixture', revision: '1', cacheMaxAgeMs: 60_000 };
const day = '2026-02-19';
const now = () => new Date('2026-02-19T03:00Z');
const body = { code: 200, data: { provinsi: 'Synthetic', kabkota: 'Synthetic', bulan: 2, tahun: 2026,
  jadwal: [{ tanggal: 19, tanggal_lengkap: day, imsak: '04:10', subuh: '04:20', dzuhur: '12:00',
    ashar: '15:00', maghrib: '18:00', isya: '19:00' }] } };

describe('local schedule burst', () => {
  it('limits parallel reads for the same approved city/day and keeps a verified offline fallback', async () => {
    const fetch = vi.fn(async () => {
      await new Promise(resolve => setTimeout(resolve, 12));
      return Response.json(body);
    });
    localStorage.clear();
    const service = createScheduleService({ profiles: [profile], fetch, now, storage: localStorage });
    const start = performance.now();
    const latencies = await Promise.all(Array.from({ length: 64 }, async (_, index) => {
      const choice = { ...city, name: 'Label ' + index, region: 'Region ' + index };
      const result = await service.load(choice, day, new AbortController().signal);
      const elapsed = performance.now() - start;
      expect(result.status).toBe('available');
      return elapsed;
    }));
    latencies.sort((a, b) => a - b);
    console.info('Local burst, n=64, requests, p50/p95 ms', fetch.mock.calls.length,
      Math.round(latencies[31]), Math.round(latencies[60]));
    expect(fetch).toHaveBeenCalledTimes(1);
    fetch.mockRejectedValue(new TypeError('offline'));
    expect(await service.load(city, day)).toMatchObject({ status: 'available', saved: true });
    expect(await service.load(city, '2026-02-20')).toMatchObject({ status: 'unavailable' });
  });

  it('shares active selections while cancelling only the obsolete subscriber', async () => {
    const fetch = vi.fn(async () => Response.json(body));
    const service = createScheduleService({ profiles: [profile], fetch, now });
    const first = new AbortController();
    const left = service.load(city, day, first.signal);
    const right = service.load(city, day, new AbortController().signal);
    first.abort();
    expect(await left).toEqual({ status: 'unavailable', reason: 'cancelled' });
    expect(await right).toMatchObject({ status: 'available' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('bounds both timetable and calendar waits when the publisher never responds', async () => {
    vi.useFakeTimers();
    try {
      const fetch: typeof globalThis.fetch = (_, options) => new Promise<Response>((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => reject(new Error('interrupted')));
      });
      const schedule = createScheduleService({ profiles: [profile], fetch, now });
      const calendar = createSeasonService({ profiles: [{ region: 'ID', evidence: 'local', revision: 1, authority: 'Test' }], fetch });
      const results: string[] = [];
      const pending = [schedule.load(city, day), calendar.load('ID', 1447)].map(async task => results.push((await task).status));
      await vi.advanceTimersByTimeAsync(10_000);
      expect(results).toEqual(['unavailable', 'unavailable']);
      await Promise.all(pending);
    } finally {
      vi.useRealTimers();
    }
  });
});

it('keeps a changed approved profile revision separate while the previous request is in flight', async () => {
  let release!: (response: Response) => void;
  const fetch = vi.fn<typeof globalThis.fetch>()
    .mockImplementationOnce(() => new Promise(resolve => { release = resolve; }))
    .mockResolvedValueOnce(Response.json(body));
  const profiles = [profile];
  const service = createScheduleService({ profiles, fetch, now });
  const earlier = service.load(city, day, new AbortController().signal);
  await Promise.resolve();
  profiles[0] = { ...profile, revision: '2' };
  const later = service.load(city, day, new AbortController().signal);
  release(Response.json(body));
  const [oldResult, newResult] = await Promise.all([earlier, later]);
  expect(oldResult).toMatchObject({ status: 'available', schedule: { revision: '1' } });
  expect(newResult).toMatchObject({ status: 'available', schedule: { revision: '2' } });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('does not coalesce dates or zones even if both use the same upstream monthly URL', async () => {
  const otherDay = '2026-02-20';
  const otherCity = { ...city, zone: 'Asia/Pontianak' };
  const fixture = { ...body, data: { ...body.data, jadwal: [
    ...body.data.jadwal,
    { ...body.data.jadwal[0], tanggal: 20, tanggal_lengkap: otherDay },
  ] } };
  const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(fixture));
  const service = createScheduleService({ profiles: [profile, { ...profile, zone: otherCity.zone }], fetch, now });
  const results = await Promise.all([
    service.load(city, day, new AbortController().signal),
    service.load(city, otherDay, new AbortController().signal),
    service.load(otherCity, day, new AbortController().signal),
  ]);
  expect(results).toMatchObject([
    { status: 'available', schedule: { day, zone: city.zone } },
    { status: 'available', schedule: { day: otherDay, zone: city.zone } },
    { status: 'available', schedule: { day, zone: otherCity.zone } },
  ]);
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(new Set(fetch.mock.calls.map((args) => args[0])).size).toBe(1);
});

it('releases the transport only after every subscriber cancels and accepts an immediate retry', async () => {
  let finishOld!: (response: Response) => void;
  const fetch = vi.fn<typeof globalThis.fetch>()
    .mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }))
    .mockResolvedValueOnce(Response.json(body));
  const service = createScheduleService({ profiles: [profile], fetch, now });
  const a = new AbortController();
  const b = new AbortController();
  const left = service.load(city, day, a.signal);
  const right = service.load(city, day, b.signal);
  await Promise.resolve();
  const transport = fetch.mock.calls[0]?.[1]?.signal;
  expect(fetch).toHaveBeenCalledTimes(1);
  a.abort();
  expect(transport?.aborted).toBe(false);
  b.abort();
  expect(transport?.aborted).toBe(true);
  expect(await Promise.all([left, right])).toEqual([
    { status: 'unavailable', reason: 'cancelled' }, { status: 'unavailable', reason: 'cancelled' },
  ]);
  const retry = service.load(city, day, new AbortController().signal);
  finishOld(Response.json({ code: 500 }));
  expect(await retry).toMatchObject({ status: 'available', saved: false });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('unblocks all subscribers at the shared deadline even when transport ignores abort', async () => {
  vi.useFakeTimers();
  try {
    let finishOld!: (response: Response) => void;
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }))
      .mockResolvedValueOnce(Response.json(body));
    const service = createScheduleService({ profiles: [profile], fetch, now });
    const outcomes: unknown[] = [];
    const pending = Array.from({ length: 2 }, () => service.load(city, day, new AbortController().signal)
      .then(result => { outcomes.push(result); }));
    await vi.advanceTimersByTimeAsync(8_001);
    expect(fetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    const snapshot = [...outcomes];
    finishOld(Response.json(body));
    await Promise.all(pending);
    expect(snapshot).toEqual([
      { status: 'unavailable', reason: 'request-failed' }, { status: 'unavailable', reason: 'request-failed' },
    ]);
    expect(await service.load(city, day, new AbortController().signal)).toMatchObject({ status: 'available' });
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

it('shares a no-store response only in flight, then refetches without a saved fallback', async () => {
  const fetch = vi.fn(async () => Response.json(body, { headers: { 'Cache-Control': 'no-store' } }));
  const storage = { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() };
  const service = createScheduleService({ profiles: [profile], fetch, now, storage });
  const active = () => service.load(city, day, new AbortController().signal);
  expect(await Promise.all([active(), active()])).toMatchObject([{ status: 'available' }, { status: 'available' }]);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(storage.setItem).not.toHaveBeenCalled();
  fetch.mockRejectedValue(new TypeError('offline'));
  expect(await active()).toMatchObject({ status: 'unavailable' });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('releases calendar subscribers even if the response body ignores cancellation', async () => {
  vi.useFakeTimers();
  try {
    const response = Response.json({});
    vi.spyOn(response, 'json').mockImplementation(() => new Promise(() => {}));
    const calendar = createSeasonService({
      profiles: [{ region: 'ID', authority: 'Test', evidence: 'synthetic', revision: 1 }],
      fetch: async () => response,
    });
    const result = vi.fn();
    void calendar.load('ID', 1447).then(result);
    await vi.advanceTimersByTimeAsync(8001);
    expect(result).toHaveBeenCalledWith({ status: 'unavailable', reason: 'request-failed' });
  } finally {
    vi.useRealTimers();
  }
});
