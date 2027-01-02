import { describe, expect, it } from 'vitest';
import { createJourney, type Day } from './index';
import 'fake-indexeddb/auto';
import { createPrivateStore } from '@/lib/private';

const today: Day = { date: '2026-03-01', zone: 'Asia/Jayapura', seasonId: 'id-1447' };
const yesterday = { ...today, date: '2026-02-28' };

function fixture() {
  const store = createPrivateStore({ owner: { kind: 'guest' }, databaseName: crypto.randomUUID() });
  return { journey: createJourney(store), store };
}

describe('personal records', () => {
  it('keeps an ongoing fast until confirmed and isolates a correction to yesterday', async () => {
    const { journey } = fixture();
    expect(await journey.getDay(today)).toEqual({});
    await journey.save(today, 'fasting', { state: 'ongoing' });
    await journey.save(yesterday, 'fasting', { state: 'completed' });
    await journey.save(yesterday, 'fasting', { state: 'not-fasting' });
    await journey.save(yesterday, 'charity', true);
    expect(await journey.getDay(today)).toEqual({ fasting: { state: 'ongoing' } });
    expect(await journey.getDay(yesterday)).toEqual({ fasting: { state: 'not-fasting' }, charity: true });
    await journey.remove(yesterday, 'fasting');
    expect(await journey.getDay(yesterday)).toEqual({ charity: true });
    await journey.undo();
    expect((await journey.getDay(yesterday)).fasting.state).toBe('not-fasting');
  });

  it('retains drafts across reopen and refuses to undo over a concurrent edit', async () => {
    const { journey, store } = fixture();
    await journey.save(today, 'draft', { text: 'draft' });
    const other = createJourney(store);
    expect((await other.getDay(today)).draft.text).toBe('draft');
    await other.save(today, 'draft', { text: 'second tab' });
    await expect(journey.undo()).rejects.toThrow();
    expect((await journey.getDay(today)).draft.text).toBe('second tab');
  });

  it('scopes undo to the affected day and preserves original record context across a city change', async () => {
    const { journey, store } = fixture();
    await journey.save(today, 'journal', { text: 'old' });
    await journey.save({ ...today, zone: 'Europe/London', seasonId: null }, 'journal', { text: 'changed' });
    expect((await store.read('day:2026-03-01:journal'))?.value).toMatchObject(today);
    expect(journey.canUndoOn(yesterday)).toBe(false);
    expect(journey.canUndoOn(today)).toBe(true);
  });

  it('rejects malformed external values and impossible dates before writing', async () => {
    const { journey, store } = fixture();
    await expect(journey.save({ ...today, date: '2026-02-29' }, 'tadarus', true)).rejects.toThrow();
    await expect(journey.save({ ...today, zone: 'no-such-zone' }, 'subuh', true)).rejects.toThrow();
    await expect(journey.save(today, 'journal', { text: '  ' })).rejects.toThrow();
    await expect(journey.setGoal(today, 'a', { title: 'x', paused: false, target: -1 })).rejects.toThrow();
    expect(await store.list()).toHaveLength(0);
  });
});
