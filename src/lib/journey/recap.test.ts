import { describe, expect, it } from 'vitest';
import { createJourney } from './index';

describe('confirmed season summary', () => {
  it('counts a single confirmed season, filters by date and withholds unconfirmed results', async () => {
    const dates = ['2026-02-17', '2026-02-18', '2026-03-18', '2026-03-19'];
    const season = { id: 'id-1447', start: dates[1], end: dates[2], status: 'confirmed' as const };
    const rows = new Map<string, unknown>();
    const journey = createJourney({
      async read<T>(key: string) {
        return rows.has(key) ? { key, value: rows.get(key) as T, version: 1, updatedAt: '' } : null;
      },
      async list<T>(prefix: string) {
        return Array.from(rows).filter(([key]) => key.startsWith(prefix))
          .map(([key, value]) => ({ key, value: value as T, version: 1, updatedAt: '' }));
      },
      async put(key, value) { rows.set(key, value); },
      async remove(key) { rows.delete(key); },
    });
    const day = { date: dates[1], seasonId: season.id, zone: 'Asia/Jakarta' };
    for (const date of dates) await journey.save({ ...day, date }, 'subuh', true);
    await journey.save(day, 'journal', { text: 'private-marker', mood: 'private-mood' });
    await journey.save(day, 'fasting', { state: 'not-fasting', reason: 'private-reason' });
    await journey.setGoal({ ...day, seasonId: null }, 'g', { title: 'private-goal', target: 2, paused: false });
    await journey.setGoal(day, 'g', { title: 'private-title', target: 3, paused: false });
    await journey.setGoal(day, 'g', { title: 'private-title', target: 5, paused: true });
    expect(await journey.goals(season.id)).toMatchObject([{ paused: true, target: 5 }]);
    expect(await journey.goals(null)).toHaveLength(1);
    const summary = await journey.recap(season);
    expect(summary).toEqual({ days: 29, completed: 0, ongoing: 0, notFasting: 1, prayers: 2,
      tarawih: 0, tadarus: 0, charity: 0, journals: 1, goals: 1 });
    expect(JSON.stringify(summary)).not.toMatch(/private|Jakarta/);
    expect(await journey.recap({ ...season, status: 'estimated' })).toBeNull();
    expect(await journey.recap({ ...season, end: dates[3] })).toMatchObject({ days: 30, prayers: 3 });
    await journey.remove(day, 'subuh');
    expect(await journey.recap(season)).toMatchObject({ prayers: 1 });
    await journey.undo();
    expect(await journey.recap(season)).toEqual(summary);
  });
});
