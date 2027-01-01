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
