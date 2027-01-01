import { describe, expect, it } from 'vitest';
import { createJourney, type Day } from './index';

const today: Day = { date: '2026-03-01', zone: 'Asia/Jayapura', seasonId: 'id-1447' };
const yesterday = { ...today, date: '2026-02-28' };

function fixture() {
  const values = new Map<string, unknown>();
  const read = async <T>(key: string) => values.has(key)
    ? { key, value: values.get(key) as T, updatedAt: '2026-03-01', version: 1 }
    : null;
  const store = {
    read,
    async list<T>(prefix = '') {
      const keys = [...values.keys()].filter(key => key.startsWith(prefix));
      return Promise.all(keys.map(async key => (await read<T>(key))!));
    },
    async put(key: string, value: unknown) { values.set(key, value); },
    async remove(key: string) { values.delete(key); },
  };
  return { journey: createJourney(store), values, store };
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
    const { journey, values } = fixture();
    await journey.save(today, 'journal', { text: 'old' });
    await journey.save({ ...today, zone: 'Europe/London', seasonId: null }, 'journal', { text: 'changed' });
    expect(values.get('day:2026-03-01:journal')).toMatchObject(today);
    expect(journey.canUndoOn(yesterday)).toBe(false);
    expect(journey.canUndoOn(today)).toBe(true);
  });

  it('rejects malformed external values and impossible dates before writing', async () => {
    const { journey, values } = fixture();
    await expect(journey.save({ ...today, date: '2026-02-29' }, 'tadarus', true)).rejects.toThrow();
    await expect(journey.save({ ...today, zone: 'no-such-zone' }, 'subuh', true)).rejects.toThrow();
    await expect(journey.save(today, 'journal', { text: '  ' })).rejects.toThrow();
    await expect(journey.setGoal(today, 'a', { title: 'x', paused: false, target: -1 })).rejects.toThrow();
    expect(values.size).toBe(0);
  });
});
