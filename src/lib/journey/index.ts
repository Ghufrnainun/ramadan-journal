import type { PrivateStore } from '@/lib/private';

export type Period = {
  id: string; start: string; end: string | null; status: 'estimated' | 'confirmed';
  startStatus?: 'estimated' | 'confirmed'; endStatus?: 'estimated' | 'confirmed';
};
export type Day = { date: string; zone: string; seasonId: string | null };
export const prayers = ['subuh', 'zuhur', 'asar', 'maghrib', 'isya'] as const;
export const activities = [...prayers, 'tarawih', 'tadarus', 'charity'] as const;
export type Fasting = { state: 'ongoing' | 'completed' | 'not-fasting'; reason?: string };
export type Journal = { text: string; mood?: string };
export type Goal = { title: string; target: number; paused: boolean };
export type Entries = Record<typeof activities[number], true> & {
  fasting: Fasting; journal: Journal; draft: Journal;
};
export type Kind = keyof Entries;
type Item = Day & { kind: Kind; data: Entries[Kind] };
type Target = Day & Goal & { id: string };
type Store = Pick<PrivateStore, 'read' | 'list' | 'put' | 'remove'>;
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;
const kinds: Kind[] = [...activities, 'fasting', 'journal', 'draft'];

function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error('invalid-record');
}

function validateDay(day: Day) {
  requireValid(day && typeof day.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date)
    && Number.isFinite(Date.parse(day.date)) && new Date(day.date).toISOString().startsWith(day.date));
  requireValid(typeof day.zone === 'string' && day.zone.length > 0
    && (day.seasonId === null || (typeof day.seasonId === 'string' && idPattern.test(day.seasonId))));
  new Intl.DateTimeFormat('en', { timeZone: day.zone });
}

function validateItem(item: Item) {
  validateDay(item);
  const { kind, data } = item;
  requireValid(kinds.includes(kind));
  if (kind === 'fasting') {
    requireValid(data && typeof data === 'object' && 'state' in data
      && ['ongoing', 'completed', 'not-fasting'].includes(data.state)
      && (data.reason === undefined || typeof data.reason === 'string'));
  } else if (kind === 'journal' || kind === 'draft') {
    requireValid(data && typeof data === 'object' && 'text' in data && typeof data.text === 'string'
      && (kind === 'draft' || data.text.trim()) && (data.mood === undefined || typeof data.mood === 'string'));
  } else {
    requireValid(data === true);
  }
}

function validateTarget(goal: Target) {
  validateDay(goal);
  requireValid(typeof goal.id === 'string' && idPattern.test(goal.id)
    && typeof goal.title === 'string' && goal.title.trim()
    && Number.isSafeInteger(goal.target) && goal.target > 0 && typeof goal.paused === 'boolean');
}

const entryKey = (date: string, kind: Kind) => `day:${date}:${kind}`;
const goalKey = (season: string | null, id: string) => `goal:${season ?? '~'}:${id}`;

// A store is bound to one owner. A revised calendar must not create a second entry for the same date.
export function createJourney(store: Store) {
  let previous: { key: string; before: unknown; after: unknown } | undefined;
  async function change(key: string, after: unknown, expectedVersion?: number | null) {
    const current = await store.read(key);
    const before = current?.value;
    const version = current?.version ?? null;
    if (expectedVersion !== undefined && expectedVersion !== version) throw new Error('conflict');
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    if (after === undefined) await store.remove(key, version);
    else await store.put(key, after, version);
    previous = { key, before, after };
  }

  async function entries(prefix = 'day:') {
    return (await store.list<Item>(prefix)).map(({ key, value }) => {
      validateItem(value);
      requireValid(key === entryKey(value.date, value.kind));
      return value;
    });
  }

  async function goals(seasonId: string | null) {
    return (await store.list<Target>(`goal:${seasonId ?? '~'}:`)).map(({ key, value }) => {
      validateTarget(value);
      requireValid(value.seasonId === seasonId && key === goalKey(seasonId, value.id));
      return value;
    });
  }

  return {
    canUndoOn(day: Day) {
      if (!previous) return false;
      return previous.key.startsWith('day:' + day.date + ':') ||
        previous.key.startsWith('goal:' + (day.seasonId ?? '~') + ':');
    },
    async discardDraft(day: Day, version: number) {
      validateDay(day);
      await store.remove(entryKey(day.date, 'draft'), version);
    },
    async snapshot(day: Day) {
      validateDay(day);
      const records = await store.list<Item>('day:' + day.date + ':');
      const values: Partial<Entries> = {};
      const versions = { journal: null as number | null, draft: null as number | null };
      for (const { key, value, version } of records) {
        validateItem(value);
        requireValid(key === entryKey(value.date, value.kind));
        Object.assign(values, { [value.kind]: value.data });
        if (value.kind === 'journal' || value.kind === 'draft') versions[value.kind] = version;
      }
      return { entries: values, versions };
    },
    async getDay(day: Day): Promise<Partial<Entries>> {
      validateDay(day);
      const rows = await entries(`day:${day.date}:`);
      return Object.fromEntries(rows.map(row => [row.kind, row.data]));
    },
    async save<K extends Kind>(day: Day, kind: K, data: Entries[K], expectedVersion?: number | null) {
      const item = { date: day.date, zone: day.zone, seasonId: day.seasonId, kind, data };
      validateItem(item);
      const key = entryKey(day.date, kind);
      const original = (await store.read<Item>(key))?.value;
      if (original) {
        validateItem(original);
        requireValid(original.kind === kind && original.date === day.date);
        item.zone = original.zone;
        item.seasonId = original.seasonId;
      }
      await change(key, item, expectedVersion);
    },
    async remove(day: Day, kind: Kind, expectedVersion?: number | null) {
      validateDay(day);
      requireValid(kinds.includes(kind));
      await change(entryKey(day.date, kind), undefined, expectedVersion);
    },
    async undo() {
      if (!previous) return;
      const { key, before, after } = previous;
      const current = await store.read(key);
      if (JSON.stringify(current?.value) !== JSON.stringify(after)) {
        throw new Error('conflict');
      }
      if (before === undefined) await store.remove(key, current?.version ?? null);
      else await store.put(key, before, current?.version ?? null);
      previous = undefined;
    },
    async setGoal(day: Day, id: string, goal: Goal) {
      const target = { date: day.date, zone: day.zone, seasonId: day.seasonId, id, title: goal.title, target: goal.target, paused: goal.paused };
      validateTarget(target);
      await change(goalKey(day.seasonId, id), target);
    },
    async removeGoal(seasonId: string | null, id: string) {
      requireValid(idPattern.test(id) && (seasonId === null || idPattern.test(seasonId)));
      await change(goalKey(seasonId, id), undefined);
    },
    goals,
    async recap(period: Period) {
      if (period.status !== 'confirmed' || !period.end ||
          period.startStatus === 'estimated' || period.endStatus === 'estimated') return null;
      for (const date of [period.start, period.end]) validateDay({ date, zone: 'UTC', seasonId: period.id });
      const days = 1 + (Date.parse(period.end) - Date.parse(period.start)) / 86400000;
      requireValid(days === 29 || days === 30);
      const rows = (await entries()).filter(row => row.seasonId === period.id &&
        row.date >= period.start && row.date <= period.end);
      const count = (kind: Kind) => rows.filter(row => row.kind === kind).length;
      const fasts = (state: Fasting['state']) => rows.filter(row =>
        row.kind === 'fasting' && typeof row.data === 'object' && 'state' in row.data && row.data.state === state).length;
      return {
        days, completed: fasts('completed'), ongoing: fasts('ongoing'), notFasting: fasts('not-fasting'),
        prayers: prayers.reduce((total, name) => total + count(name), 0),
        tarawih: count('tarawih'), tadarus: count('tadarus'), charity: count('charity'),
        journals: count('journal'), goals: (await goals(period.id)).length,
      };
    },
    async history() {
      return [...new Set((await entries()).map(row => row.date))].sort().reverse();
    },
  };
}

export type Journey = ReturnType<typeof createJourney>;
