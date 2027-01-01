import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createJourney } from '@/lib/journey';
import { createPrivateStore } from '@/lib/private';
import {
  createScheduleSelection,
  createScheduleService,
  type City,
  type ScheduleProfile,
} from '@/lib/time';

const selectedCity: City = {
  id: '101',
  name: 'Synthetic City',
  region: 'Synthetic Province',
  country: 'ID',
  zone: 'Asia/Jakarta',
  latitude: -6.2,
  longitude: 106.8,
};
const selectedDay = '2026-02-19';
const profile: Extract<ScheduleProfile, { source: 'equran' }> = {
  cityId: selectedCity.id,
  zone: selectedCity.zone,
  source: 'equran',
  revision: 'synthetic-1',
  evidence: 'Synthetic fixture',
  province: 'Synthetic Province',
  district: 'Kota Synthetic City',
};

function responseFor(date: string) {
  return new Response(JSON.stringify({
    code: 200,
    data: {
      provinsi: profile.province,
      kabkota: profile.district,
      bulan: 2,
      tahun: 2026,
      jadwal: [{
        tanggal: 19,
        tanggal_lengkap: date,
        imsak: '04:15',
        subuh: '04:25',
        dzuhur: '12:10',
        ashar: '15:10',
        maghrib: '18:10',
        isya: '19:40',
      }],
    },
  }));
}

describe('schedule and private journey acceptance', () => {
  it('ignores a late schedule for the previous city while preserving journal access', async () => {
    let release: (response: Response) => void = () => {
      throw new Error('Expected the schedule request to remain pending');
    };
    const selection = createScheduleSelection(createScheduleService({
      profiles: [profile],
      fetch: () => new Promise<Response>((resolve) => { release = resolve; }),
    }));

    const previousCity = selection.select(selectedCity, selectedDay);
    await expect(selection.select({ ...selectedCity, id: '202', name: 'Other City' }, selectedDay))
      .resolves.toMatchObject({ status: 'held' });
    release(responseFor(selectedDay));
    await expect(previousCity).resolves.toBeNull();

    const journey = createJourney(createPrivateStore({
      owner: { kind: 'guest' },
      databaseName: 'acceptance-schedule-city-switch',
    }));
    const day = { date: selectedDay, zone: selectedCity.zone, seasonId: 'ramadan-1447' };
    await journey.save(day, 'journal', { text: 'Synthetic note saved without schedule' });
    await expect(journey.getDay(day)).resolves.toMatchObject({
      journal: { text: 'Synthetic note saved without schedule' },
    });
  });

  it('does not expose a schedule response for a different local date', async () => {
    const service = createScheduleService({
      profiles: [profile],
      fetch: async () => responseFor('2026-02-18'),
    });

    await expect(service.load(selectedCity, selectedDay)).resolves.toEqual({
      status: 'unavailable',
      reason: 'invalid-response',
    });
  });
});
