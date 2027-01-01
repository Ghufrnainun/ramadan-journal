import { supabase } from '@/integrations/supabase/runtime-client';
import type { Database } from '@/integrations/supabase/types';

type SyncOperation = 'insert' | 'upsert' | 'update' | 'delete';

export interface QueuedMutation {
  id: string;
  userId: string;
  table: string;
  operation: SyncOperation;
  payload?: Record<string, unknown>;
  match?: Record<string, unknown>;
  onConflict?: string;
  createdAt: string;
  retryCount: number;
  lastError?: string;
  dedupeKey: string;
}

interface QueueMutationInput {
  userId: string;
  table: string;
  operation: SyncOperation;
  payload?: Record<string, unknown>;
  match?: Record<string, unknown>;
  onConflict?: string;
  lastError?: string;
}

export interface SyncQueueStats {
  total: number;
  pending: number;
  failed: number;
  maxRetryReached: number;
  isOnline: boolean;
}

const CACHE_PREFIX = 'myramadhanku_cache';
const QUEUE_KEY = 'myramadhanku_sync_queue';
const MAX_RETRY = 8;

const SYNC_EVENT = 'myramadhanku:sync-queue-changed';

let drainInFlight = false;
let drainTimer: ReturnType<typeof setTimeout> | null = null;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const stableStringify = (value: unknown): string => {
  if (!isObject(value)) return JSON.stringify(value);
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    sorted[key] = value[key];
  }
  return JSON.stringify(sorted);
};

const buildDedupeKey = (input: QueueMutationInput): string => {
  const match = stableStringify(input.match ?? {});
  const onConflict = input.onConflict ?? '';
  let identity = '';

  if (input.operation === 'upsert') {
    const payload = input.payload ?? {};
    const conflictColumns = onConflict
      .split(',')
      .map((column) => column.trim())
      .filter(Boolean);
    const conflictValues = conflictColumns.map((column) => ({
      column,
      value: payload[column],
    }));
    identity = `${onConflict}|${stableStringify(conflictValues)}|${match}`;
  } else if (input.operation === 'update') {
    identity = `${onConflict}|${match}`;
  } else if (input.operation === 'delete') {
    identity = match;
  } else {
    const payload = input.payload ?? {};
    if (typeof payload.id === 'string') {
      identity = `id:${payload.id}`;
    } else {
      identity = stableStringify(payload);
    }
  }

  return `${input.userId}|${input.table}|${input.operation}|${identity}`;
};

const emitQueueChanged = () => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SYNC_EVENT));
};

export const getScopedCacheKey = (resource: string, userId?: string | null) =>
  `${CACHE_PREFIX}:${userId ?? 'guest'}:${resource}`;

export const readOfflineCache = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export const writeOfflineCache = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
};

export const getSyncQueueSnapshot = (): QueuedMutation[] => {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as QueuedMutation[]) : [];
  } catch {
    return [];
  }
};

const writeQueue = (queue: QueuedMutation[]) => {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors.
  } finally {
    emitQueueChanged();
  }
};

const compactQueue = (queue: QueuedMutation[]): QueuedMutation[] => {
  const dedupeMap = new Map<string, QueuedMutation>();
  for (const item of queue) {
    const existing = dedupeMap.get(item.dedupeKey);
    if (!existing || existing.createdAt <= item.createdAt) {
      dedupeMap.set(item.dedupeKey, item);
    }
  }
  return [...dedupeMap.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
};

export const queueMutation = (input: QueueMutationInput): void => {
  const dedupeKey = buildDedupeKey(input);
  const queue = getSyncQueueSnapshot();
  queue.push({
    id: crypto.randomUUID(),
    userId: input.userId,
    table: input.table,
    operation: input.operation,
    payload: input.payload,
    match: input.match,
    onConflict: input.onConflict,
    createdAt: new Date().toISOString(),
    retryCount: 0,
    lastError: input.lastError,
    dedupeKey,
  });
  writeQueue(compactQueue(queue));
};

const legacyTables = [
  'profiles', 'daily_status', 'daily_tracker', 'reading_progress', 'dhikr_sessions',
  'ramadan_goals', 'reflections', 'tarawih_log', 'sedekah_log', 'fasting_log',
] as const satisfies readonly (keyof Database['public']['Tables'])[];

interface LegacyMutationQuery extends PromiseLike<{ error: unknown }> {
  eq(column: string, value: unknown): LegacyMutationQuery;
}

const executeMutation = async (task: QueuedMutation): Promise<void> => {
  const table = legacyTables.find((name) => name === task.table);
  if (!supabase || !table) throw new Error('Unsupported legacy mutation');
  const query = supabase.from(table);
  const payload = { ...task.payload, user_id: task.userId };
  if (task.operation === 'insert' || task.operation === 'upsert') {
    const { error } = await (task.operation === 'insert'
      ? query.insert(payload as Database['public']['Tables'][typeof table]['Insert'])
      : query.upsert(payload as Database['public']['Tables'][typeof table]['Insert'], { onConflict: task.onConflict }));
    if (error) throw error;
    return;
  }

  if (!task.match || Object.keys(task.match).length === 0) throw new Error('Missing legacy mutation match');
  const mutation = (task.operation === 'update' ? query.update(payload) : query.delete()) as unknown as LegacyMutationQuery;
  let scoped = mutation.eq('user_id', task.userId);
  for (const [column, value] of Object.entries(task.match)) scoped = scoped.eq(column, value);
  const { error } = await scoped;
  if (error) throw error;
};
export function getOwnerLegacyLocal(userId: string) {
  const prefix = getScopedCacheKey('', userId);
  const cache: Record<string, unknown> = Object.create(null);
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(prefix)) {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try {
          cache[key.slice(prefix.length)] = JSON.parse(raw);
        } catch {
          cache[key.slice(prefix.length)] = raw;
        }
      }
    }
  }
  return { cache, pending: getSyncQueueSnapshot().filter((op) => op.userId === userId) };
}

export function clearOwnerLegacyLocal(userId: string) {
  const prefix = getScopedCacheKey('', userId);
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(prefix)) localStorage.removeItem(key);
  }
  const queue = getSyncQueueSnapshot();
  if (queue.some((op) => op.userId === userId)) writeQueue(queue.filter((op) => op.userId !== userId));
}

export const getSyncQueueStats = (userId?: string | null): SyncQueueStats => {
  const queue = getSyncQueueSnapshot();
  const filtered = userId === undefined ? queue : queue.filter((item) => item.userId === userId);
  const failed = filtered.filter((item) => !!item.lastError).length;
  const maxRetryReached = filtered.filter((item) => item.retryCount >= MAX_RETRY).length;
  return {
    total: filtered.length,
    pending: filtered.length - maxRetryReached,
    failed,
    maxRetryReached,
    isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
  };
};

export const subscribeSyncQueue = (handler: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const wrapped = () => handler();
  window.addEventListener(SYNC_EVENT, wrapped);
  window.addEventListener('storage', wrapped);
  window.addEventListener('online', wrapped);
  window.addEventListener('offline', wrapped);
  return () => {
    window.removeEventListener(SYNC_EVENT, wrapped);
    window.removeEventListener('storage', wrapped);
    window.removeEventListener('online', wrapped);
    window.removeEventListener('offline', wrapped);
  };
};

export const drainSyncQueue = async (): Promise<void> => {
  if (drainInFlight || !supabase) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  drainInFlight = true;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const queue = getSyncQueueSnapshot();
    for (const task of queue) {
      if (task.userId !== user.id || task.retryCount >= MAX_RETRY) continue;
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user.id !== user.id) return;

      let failure: QueuedMutation | null = null;
      try {
        await executeMutation(task);
      } catch {
        failure = { ...task, retryCount: task.retryCount + 1, lastError: 'Legacy sync failed' };
      }

      // A mutation may have been queued while this request was in flight.
      const current = getSyncQueueSnapshot();
      if (!current.some((item) => item.id === task.id)) continue;
      writeQueue(failure
        ? current.map((item) => item.id === task.id ? failure : item)
        : current.filter((item) => item.id !== task.id));
    }
  } finally {
    drainInFlight = false;
  }
};

export const scheduleSyncQueueDrain = (delayMs = 700): void => {
  if (drainTimer) clearTimeout(drainTimer);
  drainTimer = setTimeout(() => {
    void drainSyncQueue();
  }, delayMs);
};
