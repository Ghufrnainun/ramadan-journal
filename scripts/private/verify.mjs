import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { asUser, bootstrap, files, latest, migrate, ownerA, ownerB, sessionA, sessionB } from './fixture.mjs';

const overlap = '20260207032955_c5dbeaab-ad48-4e29-aa7c-cae9dd22c34f.sql';
const reflection = '10000000-0000-4000-8000-000000000001';
const target = '10000000-0000-4000-8000-000000000002';
const key = 'journal:2027-02-08';
const id = (sequence) => '20000000-0000-4000-8000-' + String(sequence).padStart(12, '0');

async function scalar(tx, query, params) {
  return (await tx.query(query, params)).rows[0].value;
}

function apply(tx, owner, operations) {
  return scalar(tx, 'select public.private_apply($1::uuid, $2::jsonb) as value', [owner, JSON.stringify(operations)]);
}

function changes(tx, owner, after = null, limit = 100) {
  return scalar(tx, 'select public.private_changes($1::uuid, $2::text, $3::integer) as value', [owner, after, limit]);
}

function archive(tx, owner) {
  return scalar(tx, 'select public.private_legacy($1::uuid) as value', [owner]);
}

function deleteAccount(tx, owner, confirmed) {
  return scalar(tx, 'select public.private_delete_account($1::uuid, $2::boolean) as value', [owner, confirmed]);
}

function operation(sequence, value, baseVersion = 0, deleted = false, recordKey = key) {
  return { id: id(sequence), key: recordKey, value, baseVersion, deleted, createdAt: '2027-02-08T10:00:00.000Z' };
}

async function seedIdentities(database) {
  await database.exec(`
    insert into auth.users(id, email) values ('${ownerA}', 'a@example.test'), ('${ownerB}', 'b@example.test');
    insert into auth.sessions(id, user_id) values ('${sessionA}', '${ownerA}'), ('${sessionB}', '${ownerB}');
  `);
}

async function updateLegacyTarget(database) {
  await asUser(database, ownerA, sessionA,
    (tx) => tx.query("update public.ramadan_goals set title = 'Updated by the older client' where id = $1", [target]));
}

async function readAll(database, userId, sessionId) {
  const records = [];
  let after = null;
  while (true) {
    const page = await asUser(database, userId, sessionId, (tx) => changes(tx, userId, after, 64));
    records.push(...page);
    if (page.length === 0) return records;
    after = page[page.length - 1].key;
  }
}

async function freshInstall() {
  const fresh = await PGlite.create();
  try {
    await bootstrap(fresh);
    await migrate(fresh);
    await seedIdentities(fresh);
    assert.deepEqual(await asUser(fresh, ownerA, sessionA, (tx) => changes(tx, ownerA)), []);
    console.log('Fresh PostgreSQL migration chain and first authenticated request passed');
  } finally {
    await fresh.close();
  }
}

async function upgradeAndBackup() {
  const db = await PGlite.create();
  const first = operation(1, { text: 'synthetic A', date: '2027-02-08', timezone: 'Asia/Jakarta' });
  const late = operation(3, { text: 'written after backup' }, 1);
  const tombstone = operation(4, null, 2, true);
  const unique = Array.from({ length: 501 }, (_, index) =>
    operation(index + 10, { index }, 0, false, 'target:' + String(index).padStart(3, '0')));
  const postBackup = [late, ...unique, tombstone];

  try {
    await bootstrap(db);
    await migrate(db, files.filter((name) => name < overlap));
    await seedIdentities(db);
    await db.query("insert into public.reflections(id, user_id, date, prompt, content) values ($1, $2, '2026-03-21', 'Old prompt', $3)", [
      reflection, ownerA, '\u0635\u0628\u0631',
    ]);
    await migrate(db, files.filter((name) => name >= overlap && name < latest));
    await db.query("insert into public.ramadan_goals(id, user_id, goal_type, title) values ($1, $2, 'reading', 'Undated target A')", [target, ownerA]);
    await db.query("insert into public.ramadan_goals(user_id, goal_type, title) values ($1, 'prayer', 'Undated target B')", [ownerB]);

    // Simulate a late failure in the transaction, then run the original migration.
    const migration = await readFile(new URL('../../supabase/migrations/' + latest, import.meta.url), 'utf8');
    await assert.rejects(db.exec(migration.replace(/COMMIT;\s*$/, 'select 1 / 0; COMMIT;')), /division by zero/i);
    await db.exec('rollback');
    assert.equal(await scalar(db, "select to_regclass('public.private_records') as value"), null);
    await migrate(db, [latest]);
    await db.exec('grant select, insert, update, delete on public.ramadan_goals to authenticated');
    console.log('Legacy rows, interrupted migration rollback and rerun passed');

    const [ack] = await asUser(db, ownerA, sessionA, (tx) => apply(tx, ownerA, [first]));
    assert.equal(ack.status, 'applied');
    assert.equal(ack.record.version, 1);
    assert.deepEqual(await asUser(db, ownerA, sessionA, (tx) => apply(tx, ownerA, [first])), [ack]);
    await assert.rejects(asUser(db, ownerA, sessionA, (tx) => apply(tx, ownerA, [{
      ...first, value: { text: 'different request, reused ID' },
    }])), /identity already used/i);

    const clash = operation(2, { text: 'synthetic alternate' });
    const [conflict] = await asUser(db, ownerA, sessionA, (tx) => apply(tx, ownerA, [clash]));
    assert.equal(conflict.status, 'conflict');
    assert.deepEqual(conflict.record.value, first.value);
    assert.deepEqual(await asUser(db, ownerB, sessionB, (tx) => changes(tx, ownerB)), []);
    await assert.rejects(asUser(db, ownerB, sessionB, (tx) => changes(tx, ownerA)), /account changed/i);
    await assert.rejects(asUser(db, ownerB, sessionB, (tx) => apply(tx, ownerA, [first])), /account changed/i);
    await assert.rejects(asUser(db, null, null, (tx) => changes(tx, ownerA)), /permission denied/i);
    await assert.rejects(asUser(db, ownerA, sessionB, (tx) => changes(tx, ownerA)), /session expired/i);
    assert.equal(await asUser(db, ownerB, sessionB, (tx) =>
      scalar(tx, "select count(*)::int as value from public.private_records")), 0);
    await assert.rejects(asUser(db, ownerA, sessionA, (tx) =>
      tx.query("update public.private_records set value = 'null'::jsonb")), /permission denied/i);
    await assert.rejects(asUser(db, ownerA, sessionA, (tx) =>
      tx.query("delete from public.private_records")), /permission denied/i);

    const archiveA = await asUser(db, ownerA, sessionA, (tx) => archive(tx, ownerA));
    const archiveB = await asUser(db, ownerB, sessionB, (tx) => archive(tx, ownerB));
    assert.equal(archiveA.reflections[0].id, reflection);
    assert.equal(archiveA.reflections[0].date, '2026-03-21');
    assert.equal(archiveA.reflections[0].content, '\u0635\u0628\u0631');
    assert.equal(archiveA.reflections[0].prompt, 'Old prompt');
    assert.equal(archiveA.ramadan_goals[0].title, 'Undated target A');
    assert.equal(archiveA.ramadan_goals[0].season, undefined);
    assert.equal(archiveB.ramadan_goals[0].title, 'Undated target B');
    assert.deepEqual(archiveB.reflections, []);
    await assert.rejects(asUser(db, ownerB, sessionB, (tx) => archive(tx, ownerA)), /account changed/i);
    console.log('Two real PostgreSQL roles, legacy archive, receipts and conflict isolation passed');

    const backup = await db.dumpDataDir('gzip');
    for (let index = 0; index < postBackup.length; index += 64) {
      const batch = postBackup.slice(index, index + 64);
      const result = await asUser(db, ownerA, sessionA, (tx) => apply(tx, ownerA, batch));
      assert.ok(result.every((item) => item.status === 'applied'));
    }
    await updateLegacyTarget(db);
    const current = await readAll(db, ownerA, sessionA);
    assert.equal(current.length, 502);
    assert.deepEqual(current.map((row) => row.key), [key, ...unique.map((row) => row.key)]);
    assert.equal(current[0].deleted, true);
    assert.equal(current[0].version, 3);
    assert.equal(await scalar(db, "select count(*)::int as value from teman_private.receipts t where to_jsonb(t)::text like '%synthetic A%'"), 0);
    assert.deepEqual(await asUser(db, ownerA, sessionA, tx => apply(tx, ownerA, [first])), [ack]);
    assert.deepEqual(await readAll(db, ownerA, sessionA), current);
    assert.equal(await asUser(db, ownerA, sessionB, tx =>
      scalar(tx, "select count(*)::int as value from public.private_records")), 0);
    return { backup, current, first, postBackup, ack };
  } finally {
    await db.close();
  }
}

async function restoreAndDelete({ backup, current, first, postBackup, ack }) {
  const restored = await PGlite.create({ loadDataDir: backup });
  try {
    assert.equal((await readAll(restored, ownerA, sessionA)).length, 1);
    assert.deepEqual(await asUser(restored, ownerA, sessionA, (tx) => apply(tx, ownerA, [first])), [ack]);
    for (let index = 0; index < postBackup.length; index += 64) {
      const batch = postBackup.slice(index, index + 64);
      const result = await asUser(restored, ownerA, sessionA, (tx) => apply(tx, ownerA, batch));
      assert.ok(result.every((item) => item.status === 'applied'));
      assert.deepEqual(await asUser(restored, ownerA, sessionA, (tx) => apply(tx, ownerA, batch)), result);
    }
    await updateLegacyTarget(restored);
    const untime = ({ key: recordKey, value, version, deleted }) => ({ key: recordKey, value, version, deleted });
    assert.deepEqual((await readAll(restored, ownerA, sessionA)).map(untime), current.map(untime));
    const exported = await asUser(restored, ownerA, sessionA, (tx) => archive(tx, ownerA));
    assert.equal(exported.ramadan_goals[0].title, 'Updated by the older client');
    assert.equal(exported.reflections[0].id, reflection);
    console.log('Reopened physical PostgreSQL backup, replayed 503 post-backup mutations, reconciled legacy write and matched 502 records');

    assert.equal(await asUser(restored, ownerA, sessionA, (tx) => deleteAccount(tx, ownerA, false)), false);
    await assert.rejects(asUser(restored, ownerB, sessionB, (tx) => deleteAccount(tx, ownerA, true)), /account changed/i);
    assert.equal(await asUser(restored, ownerA, sessionA, (tx) => deleteAccount(tx, ownerA, true)), true);
    await assert.rejects(asUser(restored, ownerA, sessionA, (tx) => changes(tx, ownerA)), /session expired/i);
    await assert.rejects(asUser(restored, ownerA, sessionA, (tx) => tx.query(
      "insert into public.ramadan_goals(user_id, goal_type, title) values ($1, 'reading', 'Revoked')", [ownerA],
    )), /foreign key/i);
    const after = await asUser(restored, ownerB, sessionB, (tx) => archive(tx, ownerB));
    assert.equal(after.ramadan_goals[0].title, 'Undated target B');
    assert.equal(await scalar(restored, 'select count(*)::int as value from public.private_records'), 0);
    assert.equal(await scalar(restored, 'select count(*)::int as value from teman_private.receipts'), 0);
    assert.equal(await scalar(restored, 'select count(*)::int as value from auth.sessions'), 1);
    console.log('Confirmed owner deletion removed A data and sessions, preserved B data, and rejected a stale client');
  } finally {
    await restored.close();
  }
}

try {
  await freshInstall();
  await restoreAndDelete(await upgradeAndBackup());
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}