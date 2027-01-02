import type { Json } from '@/integrations/supabase/types';
import { emptyOwner, withOwner, type OwnerData } from './database';
import {
  PrivateStoreError, type PendingOperation, type PrivateChange, type PrivateErrorCode,
  type PrivateOperation, type PrivateOwner, type PrivateRecord, type PrivateRemote,
  type PrivateStatus, type PrivateStore, type PrivateSyncResult,
} from './types';
import { toJson, validChange, validKey } from './validation';

export * from './types';

interface StoreOptions {
  owner: PrivateOwner;
  databaseName?: string;
  canAccess?: () => boolean;
  remote?: PrivateRemote;
  afterAccountDeletion?: () => Promise<void>;
  onSessionRejected?: () => void;
}

const MAX_ATTEMPTS = 8;
const BATCH_SIZE = 64;
const documentId = crypto.randomUUID();
const transient = new Set<PrivateErrorCode>(['unavailable', 'response', 'offline']);

export function createPrivateStore({
  owner: initialOwner,
  databaseName = 'teman-ramadhan-private',
  canAccess = () => true,
  remote,
  afterAccountDeletion,
  onSessionRejected,
}: StoreOptions): PrivateStore {
  const owner = Object.freeze({ ...initialOwner });
  const userId = owner.kind === 'account' ? owner.userId : null;
  const ownerKey = userId === null ? 'guest' : 'account:' + userId;
  const event = databaseName + ':changed:' + ownerKey;
  let inFlight: Promise<void> | null = null;
  let deleting = false;

  function assertAccess() {
    if (deleting || !canAccess()) throw new PrivateStoreError('inactive');
  }

  function publish() {
    window.dispatchEvent(new Event(event));
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(event);
      channel.postMessage(documentId);
      channel.close();
    }
  }

  async function mutate<T>(update: (data: OwnerData, guest?: OwnerData) => T, includeGuest = false) {
    const value = await withOwner(databaseName, ownerKey, assertAccess, 'readwrite', update, includeGuest);
    publish();
    return value;
  }

  function inspect<T>(read: (data: OwnerData, persistedOrigin: string | undefined) => T) {
    return withOwner(databaseName, ownerKey, assertAccess, 'readonly',
      (data, _guest, persistedOrigin) => read(data, persistedOrigin));
  }

  function syncStatus(data: OwnerData): PrivateStatus {
    const failed = data.pending.filter((item) => item.error !== null).length;
    const error = data.syncError ?? data.pending.find((item) => item.error)?.error ?? null;
    return {
      state: owner.kind === 'guest' ? 'local' : data.conflicts.length ? 'conflict'
        : error ? 'failed' : data.pending.length || !data.synchronized ? 'pending' : 'synced',
      pending: data.pending.length,
      failed,
      conflicts: data.conflicts.length,
      error,
      nextSyncAt: nextSyncAt(data),
    };
  }

  function connection() {
    assertAccess();
    if (userId === null) throw new PrivateStoreError('invalid');
    if (!remote) throw new PrivateStoreError('unavailable');
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw new PrivateStoreError('offline');
    return { userId, remote };
  }

  function write(data: OwnerData, key: string, value: Json, deleted: boolean, expectedVersion?: number | null) {
    validateKey(key);
    const previous = data.records.find((item) => item.key === key);
    if (expectedVersion !== undefined && expectedVersion !== (previous?.deleted ? null : previous?.version ?? null)) {
      throw new PrivateStoreError('stale');
    }
    const op = operation(key, value, deleted, previous?.version ?? 0);
    const next = localChange(op);
    merge(data, next);
    if (userId) {
      const existingConflict = data.conflicts.find((item) => item.key === key);
      if (existingConflict) {
        data.conflicts.push({ operationId: op.id, key, local: op, remote: existingConflict.remote });
      } else {
        enqueue(data, op);
      }
    }
    return next;
  }

  async function runSync() {
    // Anchor this network round to the persisted owner generation, even for an empty cache.
    const { allowed, lastSyncId, origin } = await withOwner(databaseName, ownerKey, assertAccess, 'readwrite', (data) => ({
      allowed: data.syncAttempts < MAX_ATTEMPTS && data.syncAfter <= Date.now(),
      lastSyncId: data.lastSyncId,
      origin: data.origin,
    }));
    if (!allowed) return;
    const session = connection();

    function assertSyncOrigin(data: OwnerData) {
      if (data.origin !== origin) throw new PrivateStoreError('stale');
    }

    let submitted: Set<string> | null = null;
    try {
      await session.remote.verify(session.userId);
      assertAccess();
      while (true) {
        const batch = await inspect((data) => {
          assertSyncOrigin(data);
          return selectBatch(data);
        });
        if (!batch.length) break;
        submitted = new Set(batch.map((entry) => entry.id));
        const results = await session.remote.apply(session.userId, batch.map(pendingOperation));
        assertAccess();
        validateResults(batch, results);
        await mutate((data) => {
          assertSyncOrigin(data);
          acknowledge(data, batch, results);
        });
        // An older intermediary may return a partial response. Unacknowledged work stays queued.
        if (results.length < batch.length) throw new PrivateStoreError('response');
        submitted = null;
      }

      const changes = await session.remote.changes(session.userId);
      assertAccess();
      if (!Array.isArray(changes) || !changes.every(validChange)) throw new PrivateStoreError('response');
      const changed = await withOwner(databaseName, ownerKey, assertAccess, 'readwrite', (data) => {
        assertSyncOrigin(data);
        const dirty = new Set([...data.pending, ...data.conflicts].map((item) => item.key));
        let changed = false;
        for (const record of changes) {
          if (dirty.has(record.key)) continue;
          const current = data.records.find((item) => item.key === record.key);
          if (!current || current.version < record.version) {
            changed = true;
            merge(data, record);
          }
        }
        if (data.lastSyncId === lastSyncId) {
          changed ||= !data.synchronized || data.syncError !== null;
          data.lastSyncId = crypto.randomUUID();
          data.syncError = null;
          data.synchronized = true;
          data.syncAttempts = 0;
          data.syncAfter = 0;
        }
        return changed;
      });
      if (changed) publish();
    } catch (error) {
      const syncError = normalizeError(error);
      const rejected = await mutate((data) => {
        assertSyncOrigin(data);
        // Another tab may already have acknowledged this exact submission.
        if (submitted) {
          if (!data.pending.some((op) => submitted?.has(op.id))) return;
        } else if (data.lastSyncId !== lastSyncId) {
          return;
        }
        data.syncError = syncError.code;
        if (transient.has(syncError.code)) {
          if (submitted) recordFailure(data, submitted, syncError);
          data.syncAfter = Date.now() + backoff(data.syncAttempts, syncError);
          data.syncAttempts += 1;
        }
        return syncError.code === 'session';
      });
      if (rejected) onSessionRejected?.();
      throw syncError;
    }
  }

  function sync() {
    if (owner.kind !== 'account') return Promise.resolve(assertAccess());
    inFlight ??= runSync().finally(() => { inFlight = null; });
    return inFlight;
  }

  function notifySessionRejected(error: unknown) {
    if (canAccess() && error instanceof PrivateStoreError && error.code === 'session') onSessionRejected?.();
  }

  async function readFromAccount<T>(read: (session: ReturnType<typeof connection>) => Promise<T>) {
    const session = connection();
    // A different tab can remove this owner before the SDK emits a sign-out event.
    const origin = await inspect((_data, persistedOrigin) => persistedOrigin);
    try {
      await session.remote.verify(session.userId);
      assertAccess();
      const result = await read(session);
      assertAccess();
      return { result, origin };
    } catch (error) {
      notifySessionRejected(error);
      throw error;
    }
  }

  async function legacy() {
    assertAccess();
    if (!userId) return {};
    const { result, origin } = await readFromAccount((session) => session.remote.legacy(session.userId));
    return inspect((_data, current) => {
      if (origin !== current) throw new PrivateStoreError('stale');
      return result;
    });
  }

  return {
    owner,
    read: async <T = Json,>(key: string) => {
      validateKey(key);
      return inspect((data) => visibleRecords<T>(data).find((record) => record.key === key) ?? null);
    },
    list: <T = Json,>(prefix = '') =>
      inspect((data) => visibleRecords<T>(data).filter((record) => record.key.startsWith(prefix))),
    put: async (key, value, expectedVersion) => {
      const content = toJson(value);
      await mutate(data => write(data, key, content, false, expectedVersion));
    },
    remove: async (key, expectedVersion) => {
      await mutate(data => write(data, key, null, true, expectedVersion));
    },
    edit: async (changes, expectedOrigin) => {
      if (new Set(changes.map(change => change.key)).size !== changes.length) throw new PrivateStoreError('invalid');
      const edits = changes.map(change => ({
        key: change.key, expected: change.expectedVersion, deleted: 'remove' in change,
        value: 'value' in change ? toJson(change.value) : null,
      }));
      const { origin, applied } = await mutate(data => {
        if (expectedOrigin !== undefined && data.origin !== expectedOrigin) throw new PrivateStoreError('stale');
        const applied: { before?: PrivateChange; after: PrivateChange }[] = [];
        for (const { key, expected, value, deleted } of edits) {
          validateKey(key);
          const before = data.records.find(record => record.key === key && !record.deleted);
          if ((before?.version ?? null) !== expected) throw new PrivateStoreError('stale');
          if (deleted ? !before : before && sameValue(before.value, value)) continue;
          applied.push({ before, after: write(data, key, value, deleted, expected) });
        }
        return { origin: data.origin, applied };
      });
      if (!applied.length) return null;
      // Compare the whole write, including tombstones, in the same transaction as its inverse.
      return () => mutate(data => {
        if (origin !== data.origin) throw new PrivateStoreError('stale');
        for (const { before, after } of applied) {
          const current = data.records.find(record => record.key === after.key);
          if (!current || !sameRevision(current, after)) throw new PrivateStoreError('stale');
          write(data, after.key, before?.value ?? null, !before);
        }
      });
    },
    export: async () => {
      const { result: { archive, serverRecords }, origin } = userId
        ? await readFromAccount(async (session) => {
          const archive = await session.remote.legacy(session.userId);
          assertAccess();
          const serverRecords = await session.remote.changes(session.userId);
          if (!Array.isArray(serverRecords) || !serverRecords.every(validChange)) throw new PrivateStoreError('response');
          return { archive, serverRecords };
        })
        : { result: { archive: {}, serverRecords: [] }, origin: undefined };
      return inspect((data, current) => {
        if (userId && origin !== current) throw new PrivateStoreError('stale');
        const dirty = new Set([...data.pending, ...data.conflicts].map((item) => item.key));
        const records = new Map(data.records.map((record) => [record.key, record]));
        for (const record of serverRecords) {
          const local = records.get(record.key);
          if (!local || (!dirty.has(record.key) && local.version <= record.version)) records.set(record.key, record);
        }
        return {
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          records: visibleRecords([...records.values()]),
          conflicts: data.conflicts,
          pending: data.pending,
          legacy: archive,
        };
      });
    },
    legacy,
    importGuest: async (confirmed) => {
      assertAccess();
      if (!confirmed) return 0;
      if (!userId) throw new PrivateStoreError('invalid');
      return mutate((data, guest) => {
        const imported = new Set(data.imported);
        let count = 0;
        for (const record of guest?.records ?? []) {
          if (record.deleted) continue;
          const id = JSON.stringify([guest?.origin, record.key, record.version]);
          if (imported.has(id)) continue;
          imported.add(id);
          const existing = data.records.find((item) => item.key === record.key);
          if (existing && !existing.deleted && sameValue(existing.value, record.value)) continue;
          const op = operation(record.key, record.value, false, 0);
          if (existing) {
            data.conflicts.push({ operationId: op.id, key: op.key, local: op, remote: existing });
          } else {
            merge(data, localChange(op));
            enqueue(data, op);
          }
          count += 1;
        }
        data.imported = [...imported];
        return count;
      }, true);
    },
    status: () => inspect(syncStatus),
    snapshot: () => inspect(data => ({
      origin: data.records.length ? data.origin : undefined,
      records: visibleRecords(data), status: syncStatus(data), conflicts: data.conflicts,
    })),
    sync,
    retry: async () => {
      if (!userId) return;
      await mutate((data) => {
        data.pending = data.pending.map((op) => ({ ...op, attempts: 0, nextAttemptAt: 0, error: null }));
        data.syncError = null;
        data.syncAttempts = 0;
        data.syncAfter = 0;
      });
      await sync();
    },
    conflicts: () => inspect((data) => data.conflicts),
    resolve: async (operationId, choice, expectedRemote) => {
      if (choice !== 'local' && choice !== 'remote') throw new PrivateStoreError('invalid');
      const observed = await inspect((data) => data.conflicts.find((item) => item.operationId === operationId));
      if (!observed) throw new PrivateStoreError('invalid');
      if (expectedRemote !== undefined && !sameRevision(expectedRemote, observed.remote)) {
        throw new PrivateStoreError('stale');
      }
      const { result: changes, origin } = await readFromAccount((session) => session.remote.changes(session.userId));
      if (!Array.isArray(changes) || !changes.every(validChange)) throw new PrivateStoreError('response');
      const resolved = await mutate((data) => {
        if (origin !== data.origin) throw new PrivateStoreError('stale');
        const conflict = data.conflicts.find((item) => item.operationId === operationId);
        if (!conflict || !sameRevision(conflict.remote, observed.remote)) return false;
        const current = changes.find((record) => record.key === conflict.key) ?? null;
        if (!sameRevision(current, conflict.remote)) {
          data.conflicts = data.conflicts.map((item) => item.key === conflict.key ? { ...item, remote: current } : item);
          return false;
        }
        data.conflicts = data.conflicts.filter((item) => item.operationId !== operationId);
        data.records = data.records.filter((record) => record.key !== conflict.key);
        const previous = [...data.pending].reverse().find((op) => op.key === conflict.key);
        if (choice === 'local') {
          const { key, value, deleted } = conflict.local;
          const op = operation(key, value, deleted, previous ? previous.baseVersion + 1 : current?.version ?? 0);
          merge(data, localChange(op));
          enqueue(data, op);
        } else if (previous) {
          merge(data, localChange(previous));
        } else if (current) {
          merge(data, current);
        }
        return true;
      });
      if (!resolved) throw new PrivateStoreError('stale');
    },
    subscribe: (handler) => {
      const notify = () => { if (!deleting && canAccess()) handler(); };
      window.addEventListener(event, notify);
      const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(event);
      if (channel) channel.onmessage = message => {
        if (message.data !== documentId) notify();
      };
      return () => {
        channel?.close();
        window.removeEventListener(event, notify);
      };
    },
    clearLocal: async (confirmed) => {
      if (confirmed) await mutate((data) => Object.assign(data, emptyOwner()));
    },
    deleteAccount: async (confirmed) => {
      assertAccess();
      if (!confirmed) return { deleted: false, retention: 'unverified' };
      const session = connection();
      deleting = true;
      try {
        await session.remote.verify(session.userId);
        if (!canAccess()) throw new PrivateStoreError('inactive');
        await session.remote.deleteAccount(session.userId);
      } catch (error) {
        deleting = false;
        notifySessionRejected(error);
        throw error;
      }

      try {
        await withOwner(databaseName, ownerKey, () => {}, 'readwrite', (data) => Object.assign(data, emptyOwner()));
      } finally {
        try {
          await afterAccountDeletion?.();
        } finally {
          publish();
        }
      }
      return { deleted: true, retention: 'unverified' };
    },
  };
}

function validateKey(key: string) {
  if (!validKey(key)) throw new PrivateStoreError('invalid');
}

function visibleRecords<T = Json>(source: OwnerData | PrivateChange[]): PrivateRecord<T>[] {
  const records = Array.isArray(source) ? source : source.records;
  return records.filter((record) => !record.deleted).map(({ key, value, version, updatedAt }) => ({
    key, value: value as T, version, updatedAt,
  }));
}

function operation(key: string, value: Json, deleted: boolean, baseVersion: number): PrivateOperation {
  return { key, value, deleted, baseVersion, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
}

function localChange(op: PrivateOperation): PrivateChange {
  return { key: op.key, value: op.value, deleted: op.deleted, version: op.baseVersion + 1, updatedAt: op.createdAt };
}

function enqueue(data: OwnerData, op: PrivateOperation) {
  data.pending.push({ ...op, attempts: 0, nextAttemptAt: 0, error: null });
}

function pendingOperation({ id, key, value, deleted, baseVersion, createdAt }: PendingOperation): PrivateOperation {
  return { id, key, value, deleted, baseVersion, createdAt };
}

function merge(data: OwnerData, incoming: PrivateChange) {
  const index = data.records.findIndex((record) => record.key === incoming.key);
  if (index < 0) data.records.push(incoming);
  else if (data.records[index].version <= incoming.version) data.records[index] = incoming;
}

function selectBatch(data: OwnerData): PendingOperation[] {
  const seen = new Set<string>();
  const batch: PendingOperation[] = [];
  const now = Date.now();
  for (const op of data.pending) {
    if (seen.has(op.key)) continue;
    seen.add(op.key);
    if (op.attempts >= MAX_ATTEMPTS || op.nextAttemptAt > now) continue;
    batch.push(op);
    if (batch.length === BATCH_SIZE) break;
  }
  return batch;
}

// PostgreSQL jsonb can reorder object fields. Compare the actual value, including nested arrays.
function sameValue(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  if (Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(key => Object.prototype.hasOwnProperty.call(b, key) && sameValue(a[key], b[key]));
}

function validateResults(batch: PendingOperation[], results: PrivateSyncResult[]) {
  if (!Array.isArray(results)) throw new PrivateStoreError('response');
  const tasks = new Map(batch.map((op) => [op.id, op]));
  for (const result of results) {
    const op = result && tasks.get(result.id);
    if (!op || !['applied', 'conflict'].includes(result.status)
      || (result.record === null ? result.status === 'applied'
        : !validChange(result.record) || result.record.key !== op.key)
      || (result.status === 'conflict' && (result.record?.version ?? 0) === op.baseVersion)
      || (result.status === 'applied' && (result.record.version !== op.baseVersion + 1
        || result.record.deleted !== op.deleted || !sameValue(result.record.value, op.value)))) {
      throw new PrivateStoreError('response');
    }
    tasks.delete(result.id);
  }
}

function acknowledge(data: OwnerData, batch: PendingOperation[], results: PrivateSyncResult[]) {
  const tasks = new Map(batch.map((op) => [op.id, op]));
  const current = new Set(data.pending.map((op) => op.id));
  const applied = new Set(results.map((result) => result.id));
  const clashes = new Map<string, PrivateChange | null>();
  for (const result of results) {
    const op = tasks.get(result.id);
    if (!op || !current.has(op.id)) continue;
    if (result.status === 'applied' && result.record) merge(data, result.record);
    else clashes.set(op.key, result.record);
  }
  data.pending = data.pending.filter((op) => {
    if (clashes.has(op.key)) {
      data.conflicts.push({
        operationId: op.id, key: op.key, local: pendingOperation(op), remote: clashes.get(op.key) ?? null,
      });
      return false;
    }
    return !applied.has(op.id);
  });
}

function recordFailure(data: OwnerData, failed: Set<string>, error: PrivateStoreError) {
  data.pending = data.pending.map((op) => {
    if (!failed.has(op.id)) return op;
    const attempts = op.attempts + 1;
    const delay = backoff(op.attempts, error);
    return { ...op, attempts, error: error.code, nextAttemptAt: Date.now() + delay };
  });
}

function backoff(attempts: number, error: PrivateStoreError) {
  return Math.max(Math.min(60_000, 700 * 2 ** attempts), error.retryAfterMs ?? 0);
}

function normalizeError(error: unknown) {
  return error instanceof PrivateStoreError ? error : new PrivateStoreError('unavailable');
}
function sameRevision(left: PrivateChange | null, right: PrivateChange | null) {
  if (left === null || right === null) return left === right;
  return left.version === right.version && left.deleted === right.deleted
    && sameValue(left.value, right.value);
}

function nextSyncAt(data: OwnerData) {
  const seen = new Set<string>();
  let next: number | null = null;
  for (const op of data.pending) {
    if (seen.has(op.key)) continue;
    seen.add(op.key);
    if (op.attempts < MAX_ATTEMPTS && (!op.error || transient.has(op.error))) {
      next = next === null ? op.nextAttemptAt : Math.min(next, op.nextAttemptAt);
    }
  }
  if (data.syncAttempts >= MAX_ATTEMPTS) return null;
  return next === null ? data.syncAfter || null : Math.max(data.syncAfter, next);
}
