import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { loadSession } from '@/lib/journey/session';
import { createJourney } from '@/lib/journey';
import { createPrivateStore } from '@/lib/private';

function setup(name: string) {
  const store = createPrivateStore({ owner: { kind: 'guest' }, databaseName: name });
  return { store, journey: createJourney(store) };
}

const revisedSeason = {
  id: 'id-1447',
  start: '2026-02-11',
  end: '2026-03-11',
  status: 'confirmed' as const,
};

describe('recap after recovery', () => {
  it('opens healthy dates without discarding an unreadable entry from the archive', async () => {
    const { journey, store } = setup('acceptance-recap-unreadable-history');
    const date = '2025-03-05';
    const day = { date: '2026-02-12', zone: 'Asia/Jakarta', seasonId: revisedSeason.id };
    await store.put('day:' + date + ':journal', {
      date, zone: day.zone, seasonId: 'id-1446', kind: 'unknown', data: { text: 'Synthetic old note' },
    });
    await journey.save(day, 'charity', true);
    const session = await loadSession(store, journey, new Date('2026-02-12T12:00:00Z'), day.date);
    expect(session.history).toEqual([day.date, date]);
    expect(session.entries).toEqual({ charity: true });
    await expect(journey.snapshot({ ...day, date })).rejects.toThrow('invalid-record');
    expect((await store.export()).records).toHaveLength(2);
  });

  it('refuses to finalize a recap with an invalid in-season record', async () => {
    const { journey, store } = setup('acceptance-recap-invalid-current-season');
    await store.put('day:2026-02-15:journal', {
      date: '2026-02-15', zone: 'Asia/Jakarta', seasonId: revisedSeason.id, kind: 'journal', data: {},
    });
    await expect(journey.recap(revisedSeason)).rejects.toThrow('invalid-record');
  });

  it('excludes a goal dated before the revised season interval', async () => {
    const { journey } = setup('acceptance-recap-goal-before-revised-start');
    await journey.setGoal({
      date: '2026-02-10',
      zone: 'Asia/Jakarta',
      seasonId: revisedSeason.id,
    }, 'early-goal', { title: 'Synthetic early goal', target: 3, paused: false });

    const recap = await journey.recap(revisedSeason);

    expect(recap).toMatchObject({ days: 29, goals: 0 });
    await expect(journey.goals(revisedSeason.id)).resolves.toMatchObject([
      { id: 'early-goal', date: '2026-02-10' },
    ]);
  });

  it('does not let a malformed record in another season block this season recap', async () => {
    const { journey, store } = setup('acceptance-recap-isolates-corrupt-other-season');
    await store.put('day:2026-02-20:journal', {
      date: '2026-02-20',
      zone: 'Asia/Jakarta',
      seasonId: 'id-1448',
      kind: 'unknown-kind',
      data: { text: 'Synthetic unrelated data' },
    });

    await expect(journey.recap(revisedSeason)).resolves.toMatchObject({ days: 29, journals: 0 });
  });
});
