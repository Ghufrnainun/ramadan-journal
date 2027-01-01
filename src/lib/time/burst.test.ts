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
    const latencies = await Promise.all(Array.from({ length: 64 }, async () => {
      expect((await service.load(city, day)).status).toBe('available');
      return performance.now() - start;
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
