import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createJourney, type Day } from '@/lib/journey';
import { createPrivateStore } from '@/lib/private';

function setup(databaseName: string) {
  const store = createPrivateStore({ owner: { kind: 'guest' }, databaseName });
  return { store, journey: createJourney(store) };
}

describe('correction context acceptance', () => {
  it('keeps a past-day correction attached to its original date, zone, and season', async () => {
    const { journey, store } = setup('acceptance-correction-date-zone');
    const past: Day = { date: '2026-02-28', zone: 'Asia/Jakarta', seasonId: 'id-1447' };
    const current: Day = { date: '2026-03-01', zone: 'Asia/Jayapura', seasonId: 'id-1448' };
    await journey.save(past, 'fasting', { state: 'completed' });
    await journey.save(current, 'fasting', { state: 'ongoing' });

    await journey.save({ ...past, zone: current.zone, seasonId: current.seasonId }, 'fasting', { state: 'not-fasting' });

    const corrected = await store.read<{ date: string; zone: string; seasonId: string | null; data: unknown }>(
      'day:2026-02-28:fasting',
    );
    expect(corrected?.value).toMatchObject({
      date: past.date,
      zone: past.zone,
      seasonId: past.seasonId,
      data: { state: 'not-fasting' },
    });
    await expect(journey.getDay(current)).resolves.toEqual({ fasting: { state: 'ongoing' } });
  });

  it('keeps the saved journal when removing its separate draft', async () => {
    const { journey, store } = setup('acceptance-correction-draft-journal');
    const day: Day = { date: '2026-03-01', zone: 'Asia/Jakarta', seasonId: 'id-1447' };
    await journey.save(day, 'draft', { text: 'Synthetic unfinished note' });
    const draftVersion = (await journey.snapshot(day)).versions.draft;
    await journey.save(day, 'journal', { text: 'Synthetic saved note' });

    if (draftVersion === null) throw new Error('Expected draft version after saving draft');
    await journey.remove(day, 'draft', draftVersion);

    await expect(journey.getDay(day)).resolves.toEqual({ journal: { text: 'Synthetic saved note' } });
    await expect(store.read('day:2026-03-01:draft')).resolves.toBeNull();
  });

  it('does not undo another tab edit after the journey context is recreated', async () => {
    const { store, journey } = setup('acceptance-correction-two-tabs');
    const day: Day = { date: '2026-03-01', zone: 'Asia/Jakarta', seasonId: 'id-1447' };
    await journey.save(day, 'journal', { text: 'Synthetic first version' });
    const firstVersion = (await journey.snapshot(day)).versions.journal;
    const secondTab = createJourney(store);
    await secondTab.save(day, 'journal', { text: 'Synthetic second version' }, firstVersion ?? undefined);
    const recreatedContext = createJourney(store);

    await recreatedContext.undo();

    await expect(journey.getDay(day)).resolves.toEqual({ journal: { text: 'Synthetic second version' } });
  });

  it('does not resurrect a deleted journal after another tab clears local data', async () => {
    const { store, journey } = setup('acceptance-correction-clear-before-undo');
    const day: Day = { date: '2026-03-01', zone: 'Asia/Jakarta', seasonId: 'id-1447' };
    await journey.save(day, 'journal', { text: 'Synthetic journal before deletion' });
    await journey.remove(day, 'journal');
    const otherTab = createPrivateStore({ owner: { kind: 'guest' }, databaseName: 'acceptance-correction-clear-before-undo' });

    await otherTab.clearLocal(true);

    await expect(journey.undo()).rejects.toThrow();
    await expect(store.read('day:2026-03-01:journal')).resolves.toBeNull();
  });

  it('rejects undo after another tab changes a record away and back to the same value', async () => {
    const { store, journey } = setup('acceptance-correction-aba-undo');
    const day: Day = { date: '2026-03-01', zone: 'Asia/Jakarta', seasonId: 'id-1447' };
    await journey.save(day, 'journal', { text: 'Synthetic original version' });
    await journey.save(day, 'journal', { text: 'Synthetic value to restore' });
    const otherTab = createJourney(createPrivateStore({ owner: { kind: 'guest' }, databaseName: 'acceptance-correction-aba-undo' }));
    await otherTab.save(day, 'journal', { text: 'Synthetic intervening version' });
    await otherTab.save(day, 'journal', { text: 'Synthetic value to restore' });

    await expect(journey.undo()).rejects.toThrow();
    await expect(store.read<{ data: { text: string } }>('day:2026-03-01:journal')).resolves.toMatchObject({
      value: { data: { text: 'Synthetic value to restore' } },
    });
  });

  it('rejects a stale draft without overwriting the saved journal or publishing half a change', async () => {
    const { store, journey } = setup('acceptance-stale-publication');
    const day: Day = { date: '2026-03-01', zone: 'Asia/Jakarta', seasonId: 'id-1447' };
    await journey.save(day, 'journal', { text: 'First saved note' });
    await journey.save(day, 'draft', { text: 'Draft in progress' });
    const { versions } = await journey.snapshot(day);
    await createJourney(store).save(day, 'draft', { text: 'Another tab' });
    await expect(journey.saveJournal(day, { text: 'First tab' }, versions)).rejects.toMatchObject({ code: 'stale' });
    expect(await journey.getDay(day)).toEqual({
      journal: { text: 'First saved note' }, draft: { text: 'Another tab' },
    });
  });

  it('publishes a draft and undoes the whole edit in the original context', async () => {
    const { store, journey } = setup('acceptance-atomic-publication');
    const day: Day = { date: '2026-03-01', zone: 'Asia/Jayapura', seasonId: 'id-1447' };
    await journey.save(day, 'draft', { text: 'Before', mood: 'Synthetic' });
    const { versions } = await journey.snapshot(day);
    let notifications = 0;
    const unsubscribe = store.subscribe(() => { notifications += 1; });
    try {
      await journey.saveJournal({ ...day, zone: 'Europe/London', seasonId: null }, { text: 'Published' }, versions);
      expect(notifications).toBe(1);
      expect(await journey.getDay(day)).toEqual({ journal: { text: 'Published' } });
      expect((await store.read('day:2026-03-01:journal'))?.value).toMatchObject(day);
      await journey.undo();
      expect(notifications).toBe(2);
      expect(await journey.getDay(day)).toEqual({ draft: { text: 'Before', mood: 'Synthetic' } });
    } finally {
      unsubscribe();
    }
  });

  it('cannot undo a recreated record with the same value and version after a local reset', async () => {
    const { store, journey } = setup('acceptance-origin-recreated');
    const day: Day = { date: '2026-03-01', zone: 'Asia/Jakarta', seasonId: null };
    await journey.save(day, 'tarawih', true);
    await store.clearLocal(true);
    await createJourney(store).save(day, 'tarawih', true);
    await expect(journey.undo()).rejects.toMatchObject({ code: 'stale' });
    expect(await journey.getDay(day)).toEqual({ tarawih: true });
  });
});
