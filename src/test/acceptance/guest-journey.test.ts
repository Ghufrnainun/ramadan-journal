import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createJourney, type Day } from '@/lib/journey';
import { createPrivateStore } from '@/lib/private';
import { cityLocalDay, createCityIndex } from '@/lib/time';

let databaseName = 0;

function guestStore(name = `acceptance-guest-${++databaseName}`) {
  return createPrivateStore({
    owner: { kind: 'guest' },
    databaseName: name,
  });
}

const day: Day = {
  date: '2026-02-01',
  zone: 'Asia/Jakarta',
  seasonId: 'ramadan-1447',
};

describe('guest journey acceptance', () => {
  it('preserves an ongoing fast and private journal after reopening local storage', async () => {
    const name = `acceptance-reopen-${++databaseName}`;
    const store = guestStore(name);
    const journey = createJourney(store);
    await journey.save(day, 'fasting', { state: 'ongoing' });
    await journey.save(day, 'journal', { text: 'Synthetic private note' });

    const reopenedStore = createPrivateStore({
      owner: { kind: 'guest' },
      databaseName: name,
    });
    const reopenedJourney = createJourney(reopenedStore);

    await expect(reopenedJourney.getDay(day)).resolves.toMatchObject({
      fasting: { state: 'ongoing' },
      journal: { text: 'Synthetic private note' },
    });
    await expect(reopenedStore.export()).resolves.toMatchObject({
      schemaVersion: 1,
      records: expect.arrayContaining([
        expect.objectContaining({ key: 'day:2026-02-01:fasting' }),
        expect.objectContaining({ key: 'day:2026-02-01:journal' }),
      ]),
    });
  });

  it('reopens a manually selected city and derives the day in that city zone', async () => {
    const fields = [
      '101', 'Synthetic City', 'Synthetic City', '', '-6.2', '106.8', 'P', 'PPL',
      'ID', '', 'JB', '', '', '', '', '', '', 'Asia/Jakarta', '2026',
    ];
    const city = createCityIndex(fields.join('\t'), 'synthetic-1').get('101');
    if (!city) throw new Error('Synthetic city fixture was not indexed');
    const name = `acceptance-city-${++databaseName}`;
    const guest = createPrivateStore({ owner: { kind: 'guest' }, databaseName: name });
    await guest.put('city', city);

    const reopened = createPrivateStore({ owner: { kind: 'guest' }, databaseName: name });
    const savedCity = (await reopened.read<typeof city>('city'))?.value;

    expect(savedCity).toMatchObject({ id: '101', zone: 'Asia/Jakarta' });
    expect(cityLocalDay(new Date('2026-02-18T17:05:00.000Z'), savedCity!.zone)).toBe('2026-02-19');
  });

  it('keeps guest entries inaccessible from another account owner', async () => {
    const name = `acceptance-isolation-${++databaseName}`;
    const guest = guestStore(name);
    await createJourney(guest).save(day, 'journal', { text: 'Synthetic guest note' });

    const account = createPrivateStore({
      owner: { kind: 'account', userId: 'acceptance-account-b' },
      databaseName: name,
    });

    await expect(account.read('day:2026-02-01:journal')).resolves.toBeNull();
    await expect(account.list()).resolves.toEqual([]);
  });

  it('imports guest entries only after confirmation and only once for the signed-in account', async () => {
    const name = `acceptance-import-${++databaseName}`;
    const guest = guestStore(name);
    await createJourney(guest).save(day, 'journal', { text: 'Synthetic guest note' });
    const accountA = createPrivateStore({
      owner: { kind: 'account', userId: 'acceptance-account-a' },
      databaseName: name,
    });

    await expect(accountA.importGuest(false)).resolves.toBe(0);
    await expect(accountA.read('day:2026-02-01:journal')).resolves.toBeNull();
    await expect(accountA.importGuest(true)).resolves.toBe(1);
    await expect(accountA.importGuest(true)).resolves.toBe(0);
    await expect(accountA.read('day:2026-02-01:journal')).resolves.toMatchObject({
      value: expect.objectContaining({ data: { text: 'Synthetic guest note' } }),
    });

    const accountB = createPrivateStore({
      owner: { kind: 'account', userId: 'acceptance-account-b' },
      databaseName: name,
    });
    await expect(accountB.list()).resolves.toEqual([]);
  });

  it('summarizes only the selected confirmed season without exposing journal text', async () => {
    const journey = createJourney(guestStore());
    await journey.save(day, 'subuh', true);
    await journey.save(day, 'journal', { text: 'Synthetic private note' });
    await journey.save({ ...day, seasonId: 'ramadan-1448' }, 'subuh', true);
    await journey.save({ ...day, date: '2027-02-01', seasonId: 'ramadan-1448' }, 'subuh', true);

    const recap = await journey.recap({
      id: 'ramadan-1447',
      start: '2026-02-01',
      end: '2026-03-01',
      status: 'confirmed',
    });

    expect(recap).toMatchObject({ days: 29, prayers: 1, journals: 1 });
    expect(JSON.stringify(recap)).not.toContain('Synthetic private note');
    await expect(journey.recap({
      id: 'ramadan-1447',
      start: '2026-02-01',
      end: '2026-03-01',
      status: 'estimated',
    })).resolves.toBeNull();
  });
});
