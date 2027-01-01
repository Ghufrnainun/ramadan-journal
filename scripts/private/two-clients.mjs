import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import 'fake-indexeddb/auto';
import { createServer } from 'vite';
import { asUser, bootstrap, migrate, ownerA, sessionA, sessionB } from './fixture.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const journalKey = 'journal:2027-02-08';
const journal = (text) => ({ text, date: '2027-02-08', timezone: 'Asia/Jakarta' });
const goalRecords = Array.from({ length: 501 }, (_, index) => ({
  key: 'target:' + String(index).padStart(3, '0'),
  value: { target: index + 1 },
  version: 1,
}));
const temp = await realpath(tmpdir());
const cacheDir = await mkdtemp(join(temp, 'ramadan-private-two-clients-'));
const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
let online = true;
let vite;
let database;
const elapsedMs = {};
const calls = { verify: 0, apply: 0, changes: 0 };
const submissions = [];

Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { get onLine() { return online; } } });


async function timed(label, action) {
  const start = performance.now();
  try {
    return await action();
  } finally {
    elapsedMs[label] = Math.round(performance.now() - start);
  }
}

function rpc(tx, query, params) {
  return tx.query(query, params).then(({ rows }) => rows[0].value);
}

function createRemote(label, sessionId, PrivateStoreError) {
  let dropCommittedResponse = false;
  return {
    loseNextAcknowledgement() {
      dropCommittedResponse = true;
    },
    async verify(userId) {
      calls.verify += 1;
      const actual = await asUser(database, ownerA, sessionId, (tx) => rpc(tx, 'select auth.uid() as value'));
      if (actual !== userId) throw new PrivateStoreError('session');
    },
    async apply(userId, operations) {
      calls.apply += 1;
      const result = await asUser(database, ownerA, sessionId, (tx) => rpc(
        tx, 'select public.private_apply($1::uuid, $2::jsonb) as value', [userId, JSON.stringify(operations)],
      ));
      submissions.push({ label, operations, result });
      if (dropCommittedResponse) {
        dropCommittedResponse = false;
        throw new PrivateStoreError('unavailable');
      }
      return [...result].reverse();
    },
    async changes(userId) {
      const records = [];
      let cursor = null;
      const size = 200;
      while (true) {
        calls.changes += 1;
        const page = await asUser(database, ownerA, sessionId, (tx) => rpc(
          tx, 'select public.private_changes($1::uuid, $2::text, $3::integer) as value', [userId, cursor, size],
        ));
        records.push(...page);
        if (page.length < size) return records;
        cursor = page.at(-1).key;
      }
    },
    async legacy() {
      throw new Error('Legacy archive is outside this sync scenario');
    },
    async deleteAccount() {
      throw new Error('Account deletion is outside this sync scenario');
    },
  };
}

async function receipts() {
  // Privileged audit reads are only used to cross-check result counts and exact operation IDs.
  const operations = new Map(submissions.flatMap(({ operations }) => operations.map(op => [op.id, op])));
  return (await database.query(
    `select r.operation_id as id, original as request, r.response
     from teman_private.receipts r
     left join jsonb_array_elements($2::jsonb) original
       on (original ->> 'id')::uuid = r.operation_id
       and sha256(convert_to(original::text, 'UTF8')) = r.request_digest
     where r.user_id = $1`,
    [ownerA, JSON.stringify([...operations.values()])],
  )).rows;
}

function shape({ key, value, version }) {
  return { key, value, version };
}

async function sameGoals(store) {
  const actual = (await store.list('target:')).map(shape).sort((a, b) => a.key.localeCompare(b.key));
  assert.deepEqual(actual, goalRecords);
}

async function synced(store) {
  const { state, pending, failed, conflicts, error } = await store.status();
  assert.deepEqual({ state, pending, failed, conflicts, error }, {
    state: 'synced', pending: 0, failed: 0, conflicts: 0, error: null,
  });
}

async function verifyJourney(createPrivateStore, PrivateStoreError) {
  const remoteA = createRemote('A', sessionA, PrivateStoreError);
  const remoteB = createRemote('B', sessionB, PrivateStoreError);
  const owner = { kind: 'account', userId: ownerA };
  const clientA = () => createPrivateStore({ owner, databaseName: 'profile-a', remote: remoteA });
  const clientB = () => createPrivateStore({ owner, databaseName: 'profile-b', remote: remoteB });
  let first = clientA();
  const second = clientB();
  const base = journal('Baseline');
  const left = journal('First client offline edit');
  const right = journal('Second client offline edit');

  await first.put(journalKey, base);
  await first.sync();
  await second.sync();
  assert.deepEqual(shape(await second.read(journalKey)), { key: journalKey, value: base, version: 1 });

  online = false;
  const beforeOffline = { ...calls };
  await timed('enqueue_offline', async () => {
    await Promise.all([first.put(journalKey, left), second.put(journalKey, right)]);
    for (const { key, value } of goalRecords) await first.put(key, value);
  });
  await assert.rejects(first.sync(), { code: 'offline' });
  await assert.rejects(second.sync(), { code: 'offline' });
  assert.deepEqual(calls, beforeOffline);

  first = clientA();
  assert.equal((await first.status()).pending, 502);
  assert.equal((await second.status()).pending, 1);
  assert.equal((await second.list('target:')).length, 0);
  await sameGoals(first);

  online = true;
  remoteA.loseNextAcknowledgement();
  await timed('commit_then_lost_response', () => assert.rejects(first.sync(), { code: 'unavailable' }));
  const lost = submissions.at(-1);
  assert.equal(lost.label, 'A');
  assert.equal(lost.operations.length, 64);
  assert.equal(lost.result.every(({ status }) => status === 'applied'), true);
  const afterLoss = await receipts();
  assert.equal(afterLoss.length, 65);
  for (const op of lost.operations) assert.deepEqual(afterLoss.find(({ id }) => id === op.id)?.request, op);
  const failed = await first.status();
  assert.equal(failed.pending, 502);
  assert.equal(failed.failed, 64);
  assert.equal(failed.error, 'unavailable');

  first = clientA();
  assert.equal((await first.status()).pending, 502);
  const retryStart = submissions.length;
  await timed('restart_retry_sync', () => first.retry());
  const retry = submissions.slice(retryStart);
  assert.equal(retry.length, 8);
  assert.deepEqual(retry[0].operations, lost.operations);
  assert.deepEqual(retry[0].result, lost.result);
  const retried = retry.flatMap(({ operations }) => operations);
  assert.equal(retried.length, 502);
  assert.equal(new Set(retried.map(({ id }) => id)).size, 502);
  assert.deepEqual(retried.slice(1).map(({ key, value, baseVersion }) => ({
    key, value, version: baseVersion + 1,
  })), goalRecords);
  const afterRetry = await receipts();
  assert.equal(afterRetry.length, 503);
  assert.deepEqual(retried.map(({ id }) => id).sort(), afterRetry
    .filter(({ id }) => id !== submissions[0].operations[0].id).map(({ id }) => id).sort());
  await sameGoals(first);
  await synced(first);

  await timed('conflict_and_resolution', async () => {
    await second.sync();
    const initialConflicts = await second.conflicts();
    assert.equal(initialConflicts.length, 1);
    const [conflict] = initialConflicts;
    assert.equal(conflict.key, journalKey);
    assert.equal(conflict.operationId, submissions.at(-1).operations[0].id);
    assert.deepEqual(conflict.local.value, right);
    assert.deepEqual(shape(conflict.remote), { key: journalKey, value: left, version: 2 });
    assert.equal((await second.status()).pending, 0);
    assert.equal((await second.status()).state, 'conflict');

    await second.resolve(conflict.operationId, 'local');
    assert.equal((await second.status()).pending, 1);
    await second.sync();
    await first.sync();
    const resolved = { key: journalKey, value: right, version: 3 };
    assert.deepEqual(shape(await first.read(journalKey)), resolved);
    assert.deepEqual(shape(await second.read(journalKey)), resolved);
    await synced(first);
    await synced(second);
    await sameGoals(second);
  });

  await timed('delete_and_converge', async () => {
    await first.remove(journalKey, 3);
    assert.equal((await first.status()).pending, 1);
    await first.sync();
    await second.sync();
    assert.equal(await first.read(journalKey), null);
    assert.equal(await second.read(journalKey), null);
    assert.equal(await clientB().read(journalKey), null);
    await synced(first);
    await synced(second);
    await sameGoals(first);
    await sameGoals(second);
    const tombstone = await asUser(database, ownerA, sessionA, async (tx) =>
      (await tx.query('select key, value, version::integer, deleted from public.private_records where key = $1', [journalKey])).rows);
    assert.deepEqual(tombstone, [{ key: journalKey, value: null, version: 4, deleted: true }]);
    const rows = await asUser(database, ownerA, sessionA, (tx) =>
      rpc(tx, 'select count(*)::integer as value from public.private_records'));
    assert.equal(rows, 502);
  });

  const final = await receipts();
  const uniqueRequests = new Map(submissions.flatMap(({ operations }) => operations.map((op) => [op.id, op])));
  assert.equal(final.length, 506);
  assert.equal(uniqueRequests.size, final.length);
  assert.equal(final.filter(({ response }) => response.status === 'conflict').length, 1);
  for (const { id, request } of final) assert.deepEqual(uniqueRequests.get(id), request);
  assert.equal(calls.apply, 13);
  assert.equal(submissions.flatMap(({ operations }) => operations).length, 570);
  console.log(JSON.stringify({
    scenario: 'J4 two IndexedDB clients and isolated PostgreSQL',
    passed: true,
    goalRecords: goalRecords.length,
    storedRows: 502,
    receipts: final.length,
    retriedIds: lost.operations.length,
    tombstoneVersion: 4,
    finalPending: { A: 0, B: 0 },
    calls,
    elapsedMs,
  }, null, 2));
}

try {
  await timed('setup', async () => {
    vite = await createServer({
      root, cacheDir, configFile: false, envFile: false,
      resolve: { alias: { '@': join(root, 'src') } },
      server: { middlewareMode: true, hmr: false, watch: null },
      optimizeDeps: { noDiscovery: true, include: [] },
      appType: 'custom',
    });
    database = await PGlite.create();
    await bootstrap(database);
    await migrate(database);
    await database.query("insert into auth.users(id, email) values ($1, 'two-clients@example.test')", [ownerA]);
    await database.query('insert into auth.sessions(id, user_id) values ($1, $3), ($2, $3)', [sessionA, sessionB, ownerA]);
  });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() });
  const { createPrivateStore, PrivateStoreError } = await vite.ssrLoadModule('/src/lib/private/index.ts');
  await verifyJourney(createPrivateStore, PrivateStoreError);
} finally {
  try {
    const results = await Promise.allSettled([vite?.close(), database?.close()]);
    for (const result of results) if (result.status === 'rejected') throw result.reason;
  } finally {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else delete globalThis.window;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
    const target = await realpath(cacheDir);
    assert.equal(dirname(target), temp);
    assert.equal(target, cacheDir);
    await rm(target, { recursive: true });
  }
}