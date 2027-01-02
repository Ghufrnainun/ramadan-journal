import { isLocalDay } from '@/lib/time/date';
import type { PrivateEdit, PrivateRecord, PrivateStore } from '@/lib/private';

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
type Store = Pick<PrivateStore, 'read' | 'list' | 'edit' | 'snapshot'>;
export type JournalVersions = { journal: number | null; draft: number | null; origin?: string };
export type DayVersions = JournalVersions & Partial<Record<Exclude<Kind, 'journal' | 'draft'>, number>>;
const validZones = new Set<string>();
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
  if (!validZones.has(day.zone)) {
    new Intl.DateTimeFormat('en', { timeZone: day.zone });
    validZones.add(day.zone);
  }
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
  let previous: { key: string; undo: () => Promise<void> } | undefined;

  async function commit(changes: PrivateEdit[], origin?: string) {
    const undo = await store.edit(changes, origin);
    if (undo) previous = { key: changes[0].key, undo };
  }

  async function change(key: string, after: unknown, expectedVersion?: number | null, origin?: string) {
    const version = expectedVersion === undefined ? (await store.read(key))?.version ?? null : expectedVersion;
    const update = after === undefined ? { remove: true as const } : { value: after };
    await commit([{ key, expectedVersion: version, ...update }], origin);
  }

  async function save<K extends Kind>(day: Day, kind: K, data: Entries[K], expectedVersion?: number | null,
    draftVersion?: number | null, origin?: string) {
    const item = { date: day.date, zone: day.zone, seasonId: day.seasonId, kind, data };
    validateItem(item);
    const key = entryKey(day.date, kind);
    const current = await store.read<Item>(key);
    const draftKey = entryKey(day.date, 'draft');
    const original = current?.value ?? (draftVersion != null ? (await store.read<Item>(draftKey))?.value : undefined);
    if (original) {
      validateItem(original);
      requireValid(original.kind === (current ? kind : 'draft') && original.date === day.date);
      item.zone = original.zone;
      item.seasonId = original.seasonId;
    }
    const version = expectedVersion === undefined ? current?.version ?? null : expectedVersion;
    const changes: PrivateEdit[] = [{ key, value: item, expectedVersion: version }];
    if (draftVersion !== undefined) changes.push({ key: draftKey, remove: true, expectedVersion: draftVersion });
    await commit(changes, origin);
  }

  function entry(row: PrivateRecord<unknown>) {
    const item = row.value as Item;
    validateItem(item);
    requireValid(row.key === entryKey(item.date, item.kind));
    return item;
  }

  function targets(records: PrivateRecord<unknown>[], seasonId: string | null) {
    const prefix = 'goal:' + (seasonId ?? '~') + ':';
    return records.filter(row => row.key.startsWith(prefix)).map(row => {
      const value = row.value as Target;
      validateTarget(value);
      requireValid(value.seasonId === seasonId && row.key === goalKey(seasonId, value.id));
      return { ...value, version: row.version };
    });
  }

  function history(records: PrivateRecord<unknown>[]) {
    // Index dates without decoding unrelated private entries. Validate each item when opened.
    const dates = new Set<string>();
    for (const { key } of records) {
      if (!key.startsWith('day:')) continue;
      const date = key.slice(4, 14);
      requireValid(isLocalDay(date) && key[14] === ':');
      dates.add(date);
    }
    return [...dates].sort().reverse();
  }

  return {
    canUndoOn(day: Day) {
      if (!previous) return false;
      return previous.key.startsWith('day:' + day.date + ':') ||
        previous.key.startsWith('goal:' + (day.seasonId ?? '~') + ':');
    },
    async snapshot(day: Day, state?: Awaited<ReturnType<Store['snapshot']>>) {
      validateDay(day);
      const { records, origin } = state ?? await store.snapshot();
      const values: Partial<Entries> = {};
      const versions: DayVersions = { journal: null, draft: null, origin };
      const dates = history(records);
      for (const row of records) {
        if (!row.key.startsWith('day:' + day.date + ':')) continue;
        const { kind, data } = entry(row);
        Object.assign(values, { [kind]: data });
        versions[kind] = row.version;
      }
      return { entries: values, versions, goals: targets(records, day.seasonId), history: dates };
    },
    async getDay(day: Day): Promise<Partial<Entries>> {
      validateDay(day);
      const rows = (await store.list('day:' + day.date + ':')).map(entry);
      return Object.fromEntries(rows.map(row => [row.kind, row.data]));
    },
    save<K extends Kind>(day: Day, kind: K, data: Entries[K], expectedVersion?: number | null, origin?: string) {
      return save(day, kind, data, expectedVersion, undefined, origin);
    },
    saveDraft(day: Day, data: Journal, versions: JournalVersions) {
      return save(day, 'draft', data, versions.draft, undefined, versions.origin);
    },
    saveJournal(day: Day, data: Journal, versions: JournalVersions) {
      return save(day, 'journal', data, versions.journal, versions.draft, versions.origin);
    },
    async remove(day: Day, kind: Kind, expectedVersion?: number | null, origin?: string) {
      validateDay(day);
      requireValid(kinds.includes(kind));
      await change(entryKey(day.date, kind), undefined, expectedVersion, origin);
    },
    async undo() {
      if (!previous) return;
      const target = previous;
      await target.undo();
      if (previous === target) previous = undefined;
    },
    async setGoal(day: Day, id: string, goal: Goal, expectedVersion?: number | null, origin?: string) {
      const target = { date: day.date, zone: day.zone, seasonId: day.seasonId, id, title: goal.title, target: goal.target, paused: goal.paused };
      validateTarget(target);
      await change(goalKey(day.seasonId, id), target, expectedVersion, origin);
    },
    async removeGoal(seasonId: string | null, id: string, expectedVersion?: number, origin?: string) {
      requireValid(idPattern.test(id) && (seasonId === null || idPattern.test(seasonId)));
      await change(goalKey(seasonId, id), undefined, expectedVersion, origin);
    },
    async goals(seasonId: string | null) {
      return targets(await store.list('goal:'), seasonId);
    },
    async recap(period: Period) {
      if (period.status !== 'confirmed' || !period.end ||
          period.startStatus === 'estimated' || period.endStatus === 'estimated') return null;
      for (const date of [period.start, period.end]) validateDay({ date, zone: 'UTC', seasonId: period.id });
      const days = 1 + (Date.parse(period.end) - Date.parse(period.start)) / 86400000;
      requireValid(days === 29 || days === 30);
      const records = await store.list();
      const inRange = (date: string) => date >= period.start && date <= period.end;
      const rows = records.filter(({ key, value }) => {
        if (!key.startsWith('day:') || !inRange(key.slice(4, 14))) return false;
        const seasonId = (value as Partial<Day> | null)?.seasonId;
        requireValid(seasonId === null || (typeof seasonId === 'string' && idPattern.test(seasonId)));
        return seasonId === period.id;
      }).map(entry);
      const count = (kind: Kind) => rows.filter(row => row.kind === kind).length;
      const fasts = (state: Fasting['state']) => rows.filter(row =>
        row.kind === 'fasting' && typeof row.data === 'object' && 'state' in row.data && row.data.state === state).length;
      return {
        days, completed: fasts('completed'), ongoing: fasts('ongoing'), notFasting: fasts('not-fasting'),
        prayers: prayers.reduce((total, name) => total + count(name), 0),
        tarawih: count('tarawih'), tadarus: count('tadarus'), charity: count('charity'),
        journals: count('journal'), goals: targets(records, period.id).filter(goal => inRange(goal.date)).length,
      };
    },
    async history() {
      return history(await store.list('day:'));
    },
  };
}

export type Journey = ReturnType<typeof createJourney>;
