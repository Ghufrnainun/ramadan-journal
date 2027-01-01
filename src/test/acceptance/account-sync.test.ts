import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  createPrivateStore,
  type PrivateChange,
  type PrivateOperation,
  type PrivateRemote,
} from '@/lib/private';

describe('account sync acceptance', () => {
  it('keeps 501 distinct private changes through restart and synchronization', async () => {
    const databaseName = 'acceptance-account-501';
    const local = createPrivateStore({
      owner: { kind: 'account', userId: 'acceptance-account-501-user' },
      databaseName,
    });
    for (let index = 0; index < 501; index += 1) {
      await local.put(`goal:${index}`, { target: index });
    }

    const serverRecords = new Map<string, PrivateChange>();
    const remote: PrivateRemote = {
      verify: async () => {},
      changes: async () => [...serverRecords.values()],
      legacy: async () => ({}),
      deleteAccount: async () => {},
      apply: async (_userId, operations) => operations.map((operation) => {
        const record: PrivateChange = {
          key: operation.key,
          value: operation.value,
          version: operation.baseVersion + 1,
          updatedAt: operation.createdAt,
          deleted: operation.deleted,
        };
        serverRecords.set(record.key, record);
        return { id: operation.id, status: 'applied' as const, record };
      }),
    };
    const reopened = createPrivateStore({
      owner: { kind: 'account', userId: 'acceptance-account-501-user' },
      databaseName,
      remote,
    });
    expect(await reopened.status()).toMatchObject({ pending: 501 });

    await reopened.sync();

    expect(serverRecords.size).toBe(501);
    expect(await reopened.status()).toMatchObject({ state: 'synced', pending: 0 });
  });

  it('retries an operation after a lost acknowledgement without duplicating its record', async () => {
    const appliedIds = new Set<string>();
    const serverRecords = new Map<string, PrivateChange>();
    const calls: string[][] = [];
    let loseFirstAcknowledgement = true;
    const remote: PrivateRemote = {
      verify: async () => {},
      changes: async () => [...serverRecords.values()],
      legacy: async () => ({}),
      deleteAccount: async () => {},
      apply: async (_userId, operations: PrivateOperation[]) => {
        calls.push(operations.map(({ id }) => id));
        const results = operations.map((operation) => {
          if (!appliedIds.has(operation.id)) {
            appliedIds.add(operation.id);
            serverRecords.set(operation.key, {
              key: operation.key,
              value: operation.value,
              version: operation.baseVersion + 1,
              updatedAt: operation.createdAt,
              deleted: operation.deleted,
            });
          }
          return {
            id: operation.id,
            status: 'applied' as const,
            record: serverRecords.get(operation.key) ?? null,
          };
        });
        if (loseFirstAcknowledgement) {
          loseFirstAcknowledgement = false;
          throw new Error('Synthetic response lost after server write');
        }
        return results;
      },
    };
    const store = createPrivateStore({
      owner: { kind: 'account', userId: 'acceptance-account-a' },
      databaseName: 'acceptance-account-retry',
      remote,
    });
    await store.put('journal:2026-02-01', { text: 'Synthetic private entry' });

    await expect(store.sync()).rejects.toMatchObject({ code: 'unavailable' });
    expect(await store.status()).toMatchObject({ state: 'failed', pending: 1 });
    await store.retry();

    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual(calls[0]);
    expect(appliedIds.size).toBe(1);
    expect(serverRecords.size).toBe(1);
    expect(await store.status()).toMatchObject({ state: 'synced', pending: 0 });
  });

  it('preserves a conflicting edit from a second device for owner resolution', async () => {
    const serverRecords = new Map<string, PrivateChange>();
    const remote: PrivateRemote = {
      verify: async () => {},
      changes: async () => [...serverRecords.values()],
      legacy: async () => ({}),
      deleteAccount: async () => {},
      apply: async (_userId, operations) => operations.map((operation) => {
        const current = serverRecords.get(operation.key);
        if (current && current.version !== operation.baseVersion) {
          return { id: operation.id, status: 'conflict' as const, record: current };
        }
        const record: PrivateChange = {
          key: operation.key,
          value: operation.value,
          version: operation.baseVersion + 1,
          updatedAt: operation.createdAt,
          deleted: operation.deleted,
        };
        serverRecords.set(record.key, record);
        return { id: operation.id, status: 'applied' as const, record };
      }),
    };
    const options = {
      owner: { kind: 'account', userId: 'acceptance-two-devices' } as const,
      remote,
    };
    const firstDevice = createPrivateStore({ ...options, databaseName: 'acceptance-device-a' });
    const secondDevice = createPrivateStore({ ...options, databaseName: 'acceptance-device-b' });
    await firstDevice.put('journal:2026-02-01', { text: 'Synthetic first edit' });
    await firstDevice.sync();
    await secondDevice.put('journal:2026-02-01', { text: 'Synthetic second edit' });

    await secondDevice.sync();

    expect(await secondDevice.status()).toMatchObject({ state: 'conflict', pending: 0, conflicts: 1 });
    expect(await secondDevice.conflicts()).toMatchObject([{
      key: 'journal:2026-02-01',
      local: { value: { text: 'Synthetic second edit' } },
      remote: { value: { text: 'Synthetic first edit' }, version: 1 },
    }]);
  });
});
