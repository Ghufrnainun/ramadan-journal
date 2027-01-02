import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { createJourney } from '@/lib/journey';
import { loadSession } from '@/lib/journey/session';
import { createPrivateStore } from '@/lib/private';

it('reads a day, goals, history and sync state from one owner transaction', async () => {
  const store = createPrivateStore({ owner: { kind: 'guest' }, databaseName: crypto.randomUUID() });
  const journey = createJourney(store);
  const now = new Date('2026-03-01T09:00:00Z');
  const day = { date: '2026-03-01', zone: 'Asia/Jayapura', seasonId: null };
  await store.edit(Array.from({ length: 501 }, (_, index) => ({
    key: 'goal:~:' + index, expectedVersion: null,
    value: { ...day, id: String(index), target: index + 1, title: 'Synthetic', paused: false },
  })));
  await journey.save(day, 'draft', { text: 'Synthetic draft' });
  await store.put('language', 'en');
  const transactions = vi.spyOn(IDBDatabase.prototype, 'transaction');
  try {
    const times = [];
    for (let read = 0; read < 5; read++) {
      const start = performance.now();
      const session = await loadSession(store, journey, now, day.date);
      times.push(Math.round(performance.now() - start));
      expect(session).toMatchObject({ lang: 'en', history: [day.date], status: { state: 'local' },
        conflicts: [], versions: { draft: 1 }, entries: { draft: { text: 'Synthetic draft' } } });
      expect(session.goals).toHaveLength(501);
    }
    console.info('Five local session reads, 501 goals, elapsed ms and transactions', times, transactions.mock.calls.length);
    expect(transactions).toHaveBeenCalledTimes(5);
  } finally {
    transactions.mockRestore();
  }
});

it('refuses to overwrite a new journal with a reused version after another tab clears the owner', async () => {
  const store = createPrivateStore({ owner: { kind: 'guest' }, databaseName: crypto.randomUUID() });
  const journey = createJourney(store);
  const day = { date: '2026-03-01', zone: 'Asia/Jayapura', seasonId: null };
  await journey.save(day, 'journal', { text: 'Original' });
  const { versions } = await journey.snapshot(day);
  await store.clearLocal(true);
  await createJourney(store).save(day, 'journal', { text: 'New owner generation' });
  await expect(journey.saveJournal(day, { text: 'Older draft' }, versions)).rejects.toMatchObject({ code: 'stale' });
  expect((await journey.getDay(day)).journal?.text).toBe('New owner generation');
});
