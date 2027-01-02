import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createPrivateStore, PrivateStoreError, type PrivateChange, type PrivateOperation, type PrivateRemote } from './index';

describe('guest private data', () => {
  it('reopens and exports offline data from a different store instance', async () => {
    const options = { owner: { kind: 'guest' } as const, databaseName: 'guest-reopen' };
    const guest = createPrivateStore(options);
    const record = { date: '2027-02-08', timezone: 'Asia/Jakarta', text: '\u0635\u0628\u0631' };
    await guest.put('journal:2027-02-08', record);

    const reopened = createPrivateStore(options);
    expect(await reopened.read('journal:2027-02-08')).toMatchObject({ value: record, version: 1 });
    expect(await reopened.status()).toMatchObject({ state: 'local', pending: 0 });
    expect(await reopened.export()).toMatchObject({
      schemaVersion: 1,
      records: [{ key: 'journal:2027-02-08', value: record }],
      pending: [],
    });
  });
});

function account(databaseName: string, userId = 'account-a', remote?: PrivateRemote) {
  return createPrivateStore({ owner: { kind: 'account', userId }, databaseName, remote });
}

describe('account private data', () => {
  it('keeps 501 distinct operations until successful acknowledgements after restart', async () => {
    const before = account('outbox-reopen');
    for (let i = 0; i < 501; i += 1) await before.put('goal:' + i, { goal: i });

    const changes = new Map<string, PrivateChange>();
    const remote: PrivateRemote = {
      verify: async () => {},
      changes: async () => [...changes.values()],
      legacy: async () => ({}),
      deleteAccount: async () => {},
      apply: async (_userId, operations) => operations.map((operation) => {
        const record = changeFrom(operation);
        changes.set(record.key, record);
        return { id: operation.id, status: 'applied' as const, record };
      }).reverse(),
    };
    const reopened = account('outbox-reopen', 'account-a', remote);
    expect(await reopened.status()).toMatchObject({ state: 'pending', pending: 501 });
    await reopened.sync();
    expect(await reopened.status()).toMatchObject({ state: 'synced', pending: 0 });
    expect(await account('isolated-replica', 'account-a', remote).list()).toEqual([]);
    const replica = account('isolated-replica', 'account-a', remote);
    await replica.sync();
    const values = (await replica.list<{ goal: number }>('goal:'))
      .map((record) => record.value.goal)
      .sort((a, b) => a - b);
    expect(values).toEqual(Array.from({ length: 501 }, (_, index) => index));
  });
});

function changeFrom(operation: PrivateOperation, version = operation.baseVersion + 1): PrivateChange {
  return {
    key: operation.key,
    value: operation.value,
    version,
    updatedAt: operation.createdAt,
    deleted: operation.deleted,
  };
}
describe('private data recovery', () => {
  it('rejects an unknown database schema without replacing its contents', async () => {
    const name = 'newer-schema';
    const guest = createPrivateStore({ owner: { kind: 'guest' }, databaseName: name });
    await guest.put('synthetic', true);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const incoming = { schemaVersion: 7, records: [{ key: 'preserved' }] };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('owners', 'readwrite');
        tx.objectStore('owners').put(incoming, 'guest');
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      await expect(guest.read('synthetic')).rejects.toMatchObject({ code: 'corrupt' });
      await expect(guest.put('synthetic', false)).rejects.toMatchObject({ code: 'corrupt' });
      const raw = await new Promise((resolve, reject) => {
        const request = db.transaction('owners').objectStore('owners').get('guest');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      expect(raw).toEqual(incoming);
    } finally { db.close(); }
  });

  it('keeps a pending journal if the acknowledgement contains a different value', async () => {
    const store = account('mismatched-ack', 'a', {
      verify: async () => {}, legacy: async () => ({}), changes: async () => [], deleteAccount: async () => {},
      apply: async (_, batch) => batch.map(op => ({ id: op.id, status: 'applied',
        record: { ...changeFrom(op), value: { text: 'wrong' } } })),
    });
    await store.put('journal', { text: 'synthetic' });
    await expect(store.sync()).rejects.toMatchObject({ code: 'response' });
    expect(await store.status()).toMatchObject({ pending: 1, state: 'failed' });
    expect((await store.read('journal'))?.value).toEqual({ text: 'synthetic' });
  });

  it('keeps the accepted record when a tab has a stale version or storage is full', async () => {
    const options = { owner: { kind: 'guest' } as const, databaseName: 'quota-cas' };
    const first = createPrivateStore(options);
    const second = createPrivateStore(options);
    await first.put('journal', { text: 'saved' });
    const stale = await second.read('journal');
    await first.put('journal', { text: 'newer' });
    await expect(second.remove('journal', stale?.version)).rejects.toMatchObject({ code: 'stale' });

    const put = vi.spyOn(IDBObjectStore.prototype, 'put')
      .mockImplementationOnce(() => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); });
    await expect(second.put('journal', { text: 'copyable draft' })).rejects.toMatchObject({ code: 'quota' });
    put.mockRestore();
    expect(await first.read('journal')).toMatchObject({ value: { text: 'newer' } });
  });

  it('reopens the original IndexedDB data after a version upgrade is interrupted', async () => {
    const options = { owner: { kind: 'guest' } as const, databaseName: 'interrupted-schema-upgrade' };
    const before = createPrivateStore(options);
    await before.put('journal', { text: 'saved before the update' });
    const exportBefore = await before.export();

    const failed = await new Promise((resolve, reject) => {
      const upgrade = indexedDB.open(options.databaseName, 2);
      upgrade.onupgradeneeded = (event) => {
        if (event.oldVersion !== 1) {
          reject(new Error('Expected to upgrade an existing version 1 database'));
          return;
        }
        const transaction = upgrade.transaction;
        if (!transaction) {
          reject(new Error('The versionchange transaction is missing'));
          return;
        }
        const write = transaction.objectStore('owners').put({ schemaVersion: 2 }, 'guest');
        write.onsuccess = () => transaction.abort();
      };
      upgrade.onsuccess = () => {
        upgrade.result.close();
        reject(new Error('Unexpectedly committed the interrupted upgrade'));
      };
      upgrade.onerror = () => resolve(upgrade.error?.name);
    });
    expect(failed).toBe('AbortError');

    const reopened = createPrivateStore(options);
    expect((await reopened.export()).records).toEqual(exportBefore.records);
    expect((await reopened.export()).schemaVersion).toBe(exportBefore.schemaVersion);
    await reopened.put('next', true);
    expect(await reopened.list()).toHaveLength(2);
  });


  it('keeps pending work after a partial response and retries the missing operation only', async () => {
    const ids: string[][] = [];
    const changes = new Map<string, PrivateChange>();
    const remote = simulatedRemote(changes);
    const apply = remote.apply;
    remote.apply = async (id, operations) => {
      ids.push(operations.map((entry) => entry.id));
      const result = await apply(id, operations);
      return ids.length === 1 ? result.slice(0, 1) : result;
    };
    const store = account('partial-ack', 'account-a', remote);
    await store.put('a', true);
    await store.put('b', true);
    await expect(store.sync()).rejects.toMatchObject({ code: 'response' });
    expect(await store.status()).toMatchObject({ pending: 1, failed: 1 });
    await store.retry();
    expect(ids[1]).toEqual([ids[0][1]]);
    expect(await store.status()).toMatchObject({ pending: 0, state: 'synced' });
  });

  it('refreshes a remote revision before overwriting it and retains later pending writing', async () => {
    const changes = new Map<string, PrivateChange>();
    const remote = simulatedRemote(changes);
    const left = account('conflict-third-a', 'account-a', remote);
    const right = account('conflict-third-b', 'account-a', remote);
    await left.put('journal', { text: 'baseline' });
    await left.sync();
    await right.sync();
    await right.put('journal', { text: 'local first' });
    await right.put('journal', { text: 'local following' });
    await left.put('journal', { text: 'remote second' });
    await left.sync();
    await right.sync();
    const conflicts = await right.conflicts();
    expect(conflicts.map((entry) => entry.local.value)).toEqual([
      { text: 'local first' }, { text: 'local following' },
    ]);
    await left.put('journal', { text: 'remote third' });
    await left.sync();
    await expect(right.resolve(conflicts[0].operationId, 'local')).rejects.toMatchObject({ code: 'stale' });
    const updated = await right.conflicts();
    expect(updated.map((entry) => entry.remote?.value)).toEqual([
      { text: 'remote third' }, { text: 'remote third' },
    ]);
    await right.resolve(conflicts[0].operationId, 'remote');
    await right.resolve(conflicts[1].operationId, 'local');
    await right.sync();
    expect(await right.conflicts()).toEqual([]);
    expect(changes.get('journal')).toMatchObject({ value: { text: 'local following' }, version: 4 });
  });

  it('invalidates account access even when device cleanup fails after server deletion', async () => {
    const remote = simulatedRemote(new Map());
    let signedOut = false;
    const store = createPrivateStore({
      owner: { kind: 'account', userId: 'account-a' },
      databaseName: 'delete-cleanup-failure',
      remote,
      afterAccountDeletion: async () => { signedOut = true; },
    });
    await store.put('private', true);
    const write = vi.spyOn(IDBObjectStore.prototype, 'put')
      .mockImplementationOnce(() => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); });
    try {
      await expect(store.deleteAccount(true)).rejects.toMatchObject({ code: 'quota' });
      expect(signedOut).toBe(true);
      await expect(store.read('private')).rejects.toMatchObject({ code: 'inactive' });
    } finally {
      write.mockRestore();
    }
  });


  it('backs off repeated transport failures before sending pending operations', async () => {
    let verifies = 0;
    const remote = simulatedRemote(new Map());
    remote.verify = async () => {
      verifies += 1;
      throw new PrivateStoreError('unavailable', 5000);
    };
    const store = account('verify-backoff', 'account-a', remote);
    await store.put('record', { synthetic: true });
    await expect(store.sync()).rejects.toMatchObject({ code: 'unavailable' });
    expect((await store.status()).nextSyncAt).toBeGreaterThan(Date.now());
    await store.sync();
    expect(verifies).toBe(1);
    await expect(store.retry()).rejects.toMatchObject({ code: 'unavailable' });
    expect(verifies).toBe(2);
  });
});

function simulatedRemote(changes: Map<string, PrivateChange>): PrivateRemote {
  const replies = new Map<string, Awaited<ReturnType<PrivateRemote['apply']>>[number]>();
  return {
    verify: async () => {},
    changes: async () => [...changes.values()],
    legacy: async () => ({}),
    deleteAccount: async () => {},
    apply: async (_userId, operations) => operations.map((op) => {
      const previous = replies.get(op.id);
      if (previous) return previous;
      const current = changes.get(op.key) ?? null;
      if ((current?.version ?? 0) !== op.baseVersion) {
        const conflict = { id: op.id, status: 'conflict' as const, record: current };
        replies.set(op.id, conflict);
        return conflict;
      }
      const record = changeFrom(op);
      const result = { id: op.id, status: 'applied' as const, record };
      changes.set(op.key, record);
      replies.set(op.id, result);
      return result;
    }),
  };
}


describe('shared tab synchronization', () => {
  it('keeps acknowledged operations synced when another tab loses its late response', async () => {
    const server = new Map<string, PrivateChange>();
    const remote = simulatedRemote(server);
    const sent = deferred<string>();
    const response = deferred<void>();
    const slow = account('late-apply', 'account-a', {
      ...remote,
      apply: async (owner, operations) => {
        await remote.apply(owner, operations);
        sent.resolve(operations[0].id);
        await response.promise;
        throw new PrivateStoreError('unavailable');
      },
    });
    const fast = account('late-apply', 'account-a', remote);
    await slow.put('journal', { text: 'committed' });
    const late = slow.sync().catch((error: unknown) => error);
    const opId = await sent.promise;
    const apply = vi.spyOn(remote, 'apply');
    await fast.sync();
    expect(apply.mock.calls[0][1].map(({ id }) => id)).toEqual([opId]);
    response.resolve();
    await late;

    expect(await fast.status()).toMatchObject({ state: 'synced', pending: 0, failed: 0, error: null });
    expect(server.get('journal')).toMatchObject({ value: { text: 'committed' }, version: 1 });
  });

  it('does not replace a successful refresh with a pull failure from an older tab', async () => {
    const remote = simulatedRemote(new Map());
    const reached = deferred<void>();
    const reply = deferred<void>();
    const slow = account('late-pull', 'account-a', {
      ...remote,
      changes: async () => {
        reached.resolve();
        await reply.promise;
        throw new PrivateStoreError('unavailable');
      },
    });
    const fast = account('late-pull', 'account-a', remote);
    const late = slow.sync().catch((error: unknown) => error);
    await reached.promise;
    await fast.sync();
    reply.resolve();
    await late;
    expect(await fast.status()).toMatchObject({ state: 'synced', error: null, nextSyncAt: null });
  });


  it('ignores an older conflict read after a second tab has refreshed the remote choice', async () => {
    const server = new Map<string, PrivateChange>();
    const remote = simulatedRemote(server);
    const first = account('conflict-order-server', 'account-a', remote);
    const fast = account('conflict-order-tabs', 'account-a', remote);
    const reached = deferred<void>();
    const reply = deferred<void>();
    const slow = account('conflict-order-tabs', 'account-a', {
      ...remote,
      changes: async (owner) => {
        const snapshot = await remote.changes(owner);
        reached.resolve();
        await reply.promise;
        return snapshot;
      },
    });

    await first.put('journal', 'baseline');
    await first.sync();
    await fast.sync();
    await first.put('journal', 'remote second');
    await first.sync();
    await fast.put('journal', 'draft');
    await fast.sync();
    const [{ operationId }] = await fast.conflicts();

    const late = slow.resolve(operationId, 'remote').catch((error: unknown) => error);
    await reached.promise;
    await first.put('journal', 'remote third');
    await first.sync();
    await expect(fast.resolve(operationId, 'remote')).rejects.toMatchObject({ code: 'stale' });
    reply.resolve();
    expect(await late).toMatchObject({ code: 'stale' });
    expect(await fast.conflicts()).toMatchObject([{ operationId, remote: { value: 'remote third', version: 3 } }]);
  });

  it('refuses to resolve a remote version that changed after a tab rendered it', async () => {
    const server = new Map<string, PrivateChange>();
    const remote = simulatedRemote(server);
    const first = account('observed-server', 'account-a', remote);
    const fast = account('observed-tabs', 'account-a', remote);
    const slow = account('observed-tabs', 'account-a', remote);
    await first.put('journal', 'first server version');
    await first.sync();
    await slow.put('journal', 'local choice');
    await slow.sync();
    const [shown] = await slow.conflicts();

    await first.put('journal', 'second server version');
    await first.sync();
    await expect(fast.resolve(shown.operationId, 'local', shown.remote)).rejects.toMatchObject({ code: 'stale' });
    await expect(slow.resolve(shown.operationId, 'local', shown.remote)).rejects.toMatchObject({ code: 'stale' });
    expect(await slow.status()).toMatchObject({ pending: 0, conflicts: 1 });
    const [updated] = await slow.conflicts();
    await slow.resolve(updated.operationId, 'local', updated.remote);
    await slow.sync();
    expect(server.get('journal')).toMatchObject({ value: 'local choice', version: 3 });
  });


  it('keeps another owner isolated while the prior account has an unacknowledged write', async () => {
    const server = new Map<string, PrivateChange>();
    const remote = simulatedRemote(server);
    const sent = deferred<void>();
    const reply = deferred<void>();
    let active = true;
    const first = createPrivateStore({
      owner: { kind: 'account', userId: 'account-a' }, databaseName: 'sync-rebind',
      canAccess: () => active,
      remote: {
        ...remote,
        apply: async (owner, operations) => {
          const result = await remote.apply(owner, operations);
          sent.resolve();
          await reply.promise;
          return result;
        },
      },
    });
    await first.put('journal', 'only A');
    const sync = first.sync().catch((error: unknown) => error);
    await sent.promise;
    active = false;
    const second = account('sync-rebind', 'account-b');
    expect(await second.read('journal')).toBeNull();
    await second.put('journal', 'only B');
    reply.resolve();
    expect(await sync).toMatchObject({ code: 'inactive' });
    expect(await second.read('journal')).toMatchObject({ value: 'only B' });
    const reopened = account('sync-rebind', 'account-a', remote);
    expect(await reopened.status()).toMatchObject({ pending: 1 });
    await reopened.retry();
    expect(await reopened.status()).toMatchObject({ pending: 0 });
    expect(server.get('journal')).toMatchObject({ value: 'only A', version: 1 });
  });

  it('preserves queued resolutions when a second local version is kept before the first is acknowledged', async () => {
    const server = new Map<string, PrivateChange>();
    const remote = simulatedRemote(server);
    const first = account('ordered-resolution-server', 'account-a', remote);
    const leftTab = account('ordered-resolution-tabs', 'account-a', remote);
    const rightTab = account('ordered-resolution-tabs', 'account-a', remote);
    await first.put('journal', 'baseline');
    await first.sync();
    await leftTab.sync();

    await first.put('journal', 'server revision');
    await first.sync();
    await leftTab.put('journal', 'first local');
    await rightTab.put('journal', 'second local');
    await leftTab.sync();
    const conflicts = await rightTab.conflicts();
    expect(conflicts.map(({ local }) => local.value)).toEqual(['first local', 'second local']);

    await leftTab.resolve(conflicts[0].operationId, 'local');
    await rightTab.resolve(conflicts[1].operationId, 'local');
    expect((await leftTab.status()).pending).toBe(2);
    const apply = vi.spyOn(remote, 'apply');
    await rightTab.sync();
    expect(apply.mock.calls.flatMap(([, operations]) =>
      operations.map(({ value, baseVersion }) => ({ value, baseVersion })))).toEqual([
      { value: 'first local', baseVersion: 2 },
      { value: 'second local', baseVersion: 3 },
    ]);
    expect(await leftTab.read('journal')).toMatchObject({ value: 'second local', version: 4 });
    expect(await rightTab.status()).toMatchObject({ pending: 0, conflicts: 0, state: 'synced' });
  });

  it('keeps an operation pending when a claimed conflict matches its base version', async () => {
    const remote = simulatedRemote(new Map());
    remote.apply = async (_owner, operations) =>
      operations.map(({ id }) => ({ id, status: 'conflict', record: null }));
    const store = account('contradictory-conflict', 'account-a', remote);
    await store.put('journal', 'new local draft');
    await expect(store.sync()).rejects.toMatchObject({ code: 'response' });
    expect(await store.status()).toMatchObject({ pending: 1, conflicts: 0, error: 'response' });
  });


  it('caps transient retries and reopens the existing operation on explicit retry', async () => {
    const clock = vi.spyOn(Date, 'now');
    let now = new Date('2027-02-08T10:00:00Z').getTime();
    clock.mockImplementation(() => now);
    try {
      const remote = simulatedRemote(new Map());
      const ids = new Set<string>();
      let fail = true;
      let attempts = 0;
      const apply = remote.apply;
      remote.apply = async (userId, operations) => {
        attempts += 1;
        ids.add(operations[0].id);
        if (fail) throw new PrivateStoreError('unavailable');
        return apply(userId, operations);
      };
      const store = account('limit-retry', 'account-a', remote);
      await store.put('journal', 'pending');
      for (let attempt = 0; attempt < 8; attempt += 1) {
        await expect(store.sync()).rejects.toMatchObject({ code: 'unavailable' });
        now += 60_001;
      }
      await store.sync();
      expect(attempts).toBe(8);
      expect(await store.status()).toMatchObject({ pending: 1, failed: 1, nextSyncAt: null });
      fail = false;
      await store.retry();
      expect(attempts).toBe(9);
      expect(ids.size).toBe(1);
      expect(await store.status()).toMatchObject({ pending: 0, state: 'synced' });
    } finally {
      clock.mockRestore();
    }
  });
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((finish) => { resolve = finish; });
  return { promise, resolve };
}


describe('private store across account changes and restarts', () => {
  it.each(['legacy', 'export'] as const)('rejects a late %s after another tab deletes the owner', async action => {
    const name = 'deleted-account-late-' + action;
    const remote = simulatedRemote(new Map());
    const fetched = deferred<void>();
    const release = deferred<void>();
    const slow = account(name, 'account-a', {
      ...remote,
      legacy: async () => {
        fetched.resolve();
        await release.promise;
        return { profiles: [{ name: 'Synthetic past owner' }] };
      },
    });
    const other = account(name, 'account-a', remote);
    await other.put('journal', 'Synthetic private writing');
    await other.sync();
    const read = slow[action]();
    await fetched.promise;
    await other.deleteAccount(true);
    release.resolve();
    await expect(read).rejects.toMatchObject({ code: 'stale' });
    expect(await slow.list()).toEqual([]);
  });

  it('keeps owner export read-only when local writes fail', async () => {
    const store = account('quota-readable-export', 'account-a', simulatedRemote(new Map()));
    await store.put('journal', 'Synthetic pending writing');
    const write = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    try {
      expect((await store.export()).records).toMatchObject([{ key: 'journal', value: 'Synthetic pending writing' }]);
      expect(write).not.toHaveBeenCalled();
    } finally {
      write.mockRestore();
    }
  });

  it('does not restore the old account cache when a pull finishes after deletion in another tab', async () => {
    const server = new Map<string, PrivateChange>();
    const remote = simulatedRemote(server);
    const fetched = deferred<void>();
    const reply = deferred<void>();
    const fast = account('deleted-account-tabs', 'account-a', remote);
    const slow = account('deleted-account-tabs', 'account-a', {
      ...remote,
      changes: async (owner) => {
        const snapshot = await remote.changes(owner);
        fetched.resolve();
        await reply.promise;
        return snapshot;
      },
    });
    remote.deleteAccount = async () => { server.clear(); };
    await fast.put('journal', 'old private writing');
    await fast.sync();

    const sync = slow.sync().catch((error: unknown) => error);
    await fetched.promise;
    await fast.deleteAccount(true);
    const guest = createPrivateStore({ owner: { kind: 'guest' }, databaseName: 'deleted-account-tabs' });
    await guest.put('journal', 'guest writing');
    reply.resolve();
    await sync;

    expect(await account('deleted-account-tabs', 'account-a').read('journal')).toBeNull();
    expect(await guest.read('journal')).toMatchObject({ value: 'guest writing' });
  });

  it('treats a repeated guest import as already present after the account cache is cleared', async () => {
    const databaseName = 'import-after-cache-clear';
    const guest = createPrivateStore({ owner: { kind: 'guest' }, databaseName });
    const server = new Map<string, PrivateChange>();
    const remote = simulatedRemote(server);
    const store = account(databaseName, 'account-a', remote);
    await guest.put('journal', { text: 'guest draft', mood: 'calm' });
    expect(await store.importGuest(true)).toBe(1);
    await store.sync();
    await store.clearLocal(true);

    const restored = account(databaseName, 'account-a', remote);
    await restored.sync();
    expect(await restored.importGuest(true)).toBe(0);
    expect(await restored.status()).toMatchObject({ pending: 0, conflicts: 0, state: 'synced' });
    expect(await restored.read('journal')).toMatchObject({ value: { text: 'guest draft', mood: 'calm' }, version: 1 });
  });

  it('keeps changed guest writing separate until an explicit conflict choice', async () => {
    const databaseName = 'changed-guest-revision';
    const guest = createPrivateStore({ owner: { kind: 'guest' }, databaseName });
    const remote = simulatedRemote(new Map());
    const store = account(databaseName, 'account-a', remote);
    await guest.put('journal', 'first guest writing');
    expect(await store.importGuest(true)).toBe(1);
    await store.sync();
    await guest.put('journal', 'second guest writing');
    const reopened = account(databaseName, 'account-a', remote);
    expect(await reopened.importGuest(true)).toBe(1);
    expect(await store.importGuest(true)).toBe(0);
    const [conflict] = await reopened.conflicts();
    expect(conflict.local.value).toBe('second guest writing');
    expect(conflict.remote?.value).toBe('first guest writing');
    expect(await reopened.read('journal')).toMatchObject({ value: 'first guest writing' });
    await reopened.resolve(conflict.operationId, 'local', conflict.remote);
    await reopened.sync();
    expect(await reopened.read('journal')).toMatchObject({ value: 'second guest writing', version: 2 });
    expect(await reopened.importGuest(true)).toBe(0);
    expect(await guest.read('journal')).toMatchObject({ value: 'second guest writing' });
  });

  it.each(['export', 'legacy', 'deleteAccount'] as const)(
    'revokes the active cache binding when the server rejects the session during %s',
    async (action) => {
      let active = true;
      const remote = simulatedRemote(new Map());
      const reject = vi.fn(() => { active = false; });
      const databaseName = 'rejected-session-' + action;
      const store = createPrivateStore({
        owner: { kind: 'account', userId: 'account-a' }, databaseName,
        remote, canAccess: () => active, onSessionRejected: reject,
      });
      await store.put('journal', 'only the account owner');
      async function rejected(): Promise<never> {
        throw new PrivateStoreError('session');
      }
      if (action === 'export') remote.changes = rejected;
      if (action === 'legacy') remote.legacy = rejected;
      if (action === 'deleteAccount') remote.deleteAccount = rejected;

      await expect(store[action](true)).rejects.toMatchObject({ code: 'session' });
      expect(reject).toHaveBeenCalledOnce();
      await expect(store.read('journal')).rejects.toMatchObject({ code: 'inactive' });
      const reopened = account(databaseName, 'account-a', remote);
      expect(await reopened.status()).toMatchObject({ pending: 1 });
    },
  );


  it('copies an approved guest revision once per owner across tabs and preserves rollback', async () => {
    const databaseName = 'import-across-accounts';
    let owner = 'account-a';
    const guest = createPrivateStore({ owner: { kind: 'guest' }, databaseName });
    const asOwner = (userId: string) => createPrivateStore({
      owner: { kind: 'account', userId }, databaseName, canAccess: () => owner === userId,
    });
    const tabA = asOwner('account-a');
    await guest.put('journal', 'guest revision');
    expect(await tabA.importGuest(false)).toBe(0);
    const write = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    try {
      await expect(tabA.importGuest(true)).rejects.toMatchObject({ code: 'quota' });
    } finally {
      write.mockRestore();
    }
    expect(await tabA.list()).toEqual([]);
    const copies = await Promise.all([tabA.importGuest(true), asOwner('account-a').importGuest(true)]);
    expect(copies.sort()).toEqual([0, 1]);
    expect(await tabA.status()).toMatchObject({ pending: 1, conflicts: 0 });
    owner = 'account-b';
    await expect(tabA.importGuest(true)).rejects.toMatchObject({ code: 'inactive' });
    const tabB = asOwner('account-b');
    expect(await tabB.list()).toEqual([]);
    expect(await tabB.importGuest(false)).toBe(0);
    expect(await tabB.importGuest(true)).toBe(1);
    owner = 'account-a';
    const reopened = asOwner('account-a');
    expect(await reopened.importGuest(true)).toBe(0);
    expect(await reopened.status()).toMatchObject({ pending: 1, conflicts: 0 });
    expect(await guest.read('journal')).toMatchObject({ value: 'guest revision' });
  });
});
