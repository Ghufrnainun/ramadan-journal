import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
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
    await bootstrap(db, { legacyApiGrants: true });
    await migrate(db, files.filter((name) => name < overlap));
    await seedIdentities(db);
    await db.query("insert into public.reflections(id, user_id, date, prompt, content) values ($1, $2, '2026-03-21', 'Old prompt', $3)", [
      reflection, ownerA, '\u0635\u0628\u0631',
    ]);
    await migrate(db, files.filter((name) => name >= overlap && name < latest));
    await db.query("insert into public.ramadan_goals(id, user_id, goal_type, title) values ($1, $2, 'reading', 'Undated target A')", [target, ownerA]);
    await db.query("insert into public.ramadan_goals(user_id, goal_type, title) values ($1, 'prayer', 'Undated target B')", [ownerB]);

    // Snapshot from before parent ownership was enforced: B has a legitimate
    // activity note that references a pre-existing private item owned by A.
    const oldItemA = await insertLegacy(db, 'checklist_items', ownerA);
    const ownItemB = await insertLegacy(db, 'checklist_items', ownerB);
    const oldEntryB = await insertLegacy(db, 'daily_checklist', ownerB, {
      item_id: oldItemA.id, date: '2026-03-21', note: 'Older fixture note', completed: true,
    });

    // Simulate a late failure in the transaction, then run the original migration.
    const migration = await readFile(new URL('../../supabase/migrations/' + latest, import.meta.url), 'utf8');
    await assert.rejects(db.exec(migration.replace(/COMMIT;\s*$/, 'select 1 / 0; COMMIT;')), /division by zero/i);
    await db.exec('rollback');
    assert.equal(await scalar(db, "select to_regclass('public.private_records') as value"), null);
    await migrate(db, [latest]);
    await migrate(db, files.filter((name) => name > latest));
    console.log('Legacy rows, interrupted migration rollback and rerun passed');

    await verifyChecklistUpgrade(db, { oldItemA, ownItemB, oldEntryB });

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

const legacyTables = [
  ['profiles', { display_name: 'Synthetic profile' }],
  ['reading_progress', { surah_number: 2, ayah_number: 142 }],
  ['dhikr_sessions', { preset_id: 'synthetic-preset' }],
  ['daily_tracker', {}],
  ['fasting_log', {}],
  ['tarawih_log', {}],
  ['sedekah_log', {}],
  ['ramadan_goals', { goal_type: 'reading', title: 'Synthetic goal' }],
  ['daily_status', {}],
  ['reflections', { content: 'Synthetic reflection' }],
  ['checklist_items', { label_id: 'Sintetis', label_en: 'Synthetic' }],
  ['daily_checklist', {}],
  ['dhikr_presets', {
    label_id: 'Sintetis', label_en: 'Synthetic', arabic: 'Synthetic', transliteration: 'Synthetic',
    meaning_id: 'Sintetis', meaning_en: 'Synthetic',
  }],
  ['bookmarks', { type: 'quran', title: 'Synthetic bookmark' }],
  ['juz30_memorization_progress', { surah_number: 78 }],
];
const publicDefaults = new Set(['checklist_items', 'dhikr_presets']);
const expectedTables = [
  ...legacyTables.map(([table]) => 'public.' + table),
  'public.quotes', 'public.private_records', 'teman_private.receipts',
].sort();
const fixtures = new Map(legacyTables);
const accountA = (db, call) => asUser(db, ownerA, sessionA, call);
const accountB = (db, call) => asUser(db, ownerB, sessionB, call);
const anon = (db, call) => asUser(db, null, null, call);
const isRlsViolation = (error) => error.code === '42501' && /row-level security/i.test(error.message);

async function assertRlsInventory(db) {
  const { rows } = await db.query(`
    select n.nspname || '.' || c.relname as name, c.relrowsecurity as enabled
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'teman_private') and c.relkind in ('r', 'p')
  `);
  assert.deepEqual(rows.map(({ name }) => name).sort(), expectedTables, 'RLS table inventory');
  for (const { name, enabled } of rows) assert.equal(enabled, true, name + ': RLS disabled');
}

async function insertLegacy(tx, table, owner, extra = {}) {
  const values = { user_id: owner, ...fixtures.get(table), ...extra };
  const columns = Object.keys(values).join(', ');
  const parameters = Object.keys(values).map((_, index) => '$' + (index + 1)).join(', ');
  const { rows } = await tx.query(
    `insert into public.${table}(${columns}) values (${parameters}) returning id, user_id`, Object.values(values),
  );
  return rows[0];
}

async function assertVisibleRows(db, table, rows, shared) {
  for (const [asAccount, owner] of [[accountA, ownerA], [accountB, ownerB]]) {
    const actual = await asAccount(db, (tx) => tx.query(`select id, user_id from public.${table}`));
    const expected = shared ? [rows.get(owner), shared] : [rows.get(owner)];
    assert.deepEqual(actual.rows.sort(byId), expected.sort(byId), table + ': authenticated row visibility');
  }
  const publicRows = await anon(db, (tx) => tx.query(`select id, user_id from public.${table}`));
  assert.deepEqual(publicRows.rows, shared ? [shared] : [], table + ': anonymous row visibility');
}

const byId = (left, right) => left.id.localeCompare(right.id);

async function assertAnonymousWritesBlocked(db, table) {
  await anon(db, async (tx) => {
    // No WHERE or RETURNING, so SELECT policies cannot mask a permissive write policy.
    assert.equal((await tx.query(`update public.${table} set created_at = '2027-03-01T00:00:00Z'`)).affectedRows,
      0, table + ': anonymous update');
    assert.equal((await tx.query(`delete from public.${table}`)).affectedRows, 0, table + ': anonymous delete');
  });
}


async function verifyLegacyPolicies(db) {
  const saved = new Map();
  for (const [table] of legacyTables) {
    const extra = (owner) => table === 'daily_checklist' ? { item_id: saved.get('checklist_items').get(owner).id } : {};
    const rows = new Map([
      [ownerA, await accountA(db, (tx) => insertLegacy(tx, table, ownerA, extra(ownerA)))],
      [ownerB, await accountB(db, (tx) => insertLegacy(tx, table, ownerB, extra(ownerB)))],
    ]);
    const shared = publicDefaults.has(table) ? await insertLegacy(db, table, null) : undefined;
    saved.set(table, rows);
    await assertVisibleRows(db, table, rows, shared);
    await assertAnonymousWritesBlocked(db, table);
    const rowA = rows.get(ownerA);
    const rowB = rows.get(ownerB);

    await assert.rejects(accountB(db, (tx) => insertLegacy(tx, table, ownerA, extra(ownerA))),
      isRlsViolation, table + ': B insert as A');
    await assert.rejects(anon(db, (tx) => insertLegacy(tx, table, ownerB, extra(ownerB))),
      isRlsViolation, table + ': anonymous insert as B');
    await assert.rejects(accountA(db, (tx) => tx.query(`update public.${table} set user_id = $1 where id = $2`,
      [ownerB, rowA.id])), isRlsViolation, table + ': A cannot reassign a row to B');

    await accountB(db, async (tx) => {
      const cross = await tx.query(`update public.${table} set created_at = '2027-03-01T00:00:00Z' where id = $1`, [rowA.id]);
      assert.equal(cross.affectedRows, 0, table + ': B update A row');
      const own = await tx.query(`update public.${table} set created_at = '2027-03-01T00:00:00Z'
        where id = $1 returning extract(year from created_at)::int as year`, [rowB.id]);
      assert.deepEqual(own.rows, [{ year: 2027 }], table + ': B update own row');
      assert.equal((await tx.query(`delete from public.${table} where id = $1`, [rowA.id])).affectedRows, 0,
        table + ': B delete A row');
      await tx.exec('savepoint fixture_delete');
      assert.equal((await tx.query(`delete from public.${table}`)).affectedRows, 1, table + ': only the owner row is deletable');
      await tx.exec('rollback to savepoint fixture_delete');
    });
  }

  const exports = [
    [ownerA, await accountA(db, (tx) => archive(tx, ownerA))],
    [ownerB, await accountB(db, (tx) => archive(tx, ownerB))],
  ];
  for (const [owner, result] of exports) {
    assert.deepEqual(Object.keys(result).sort(), legacyTables.map(([table]) => table).sort(), 'legacy archive table scope');
    for (const [table] of legacyTables) {
      assert.deepEqual(result[table].map(({ id, user_id }) => ({ id, user_id })), [saved.get(table).get(owner)],
        table + ': owner-scoped archive excludes other owners and defaults');
    }
  }
  return saved;
}

async function verifyChecklistOwnership(db, saved) {
  const aItem = saved.get('checklist_items').get(ownerA).id;
  const bEntry = saved.get('daily_checklist').get(ownerB).id;
  const shared = await scalar(db, "select id as value from public.checklist_items where user_id is null");
  await assert.rejects(accountB(db, (tx) => insertLegacy(tx, 'daily_checklist', ownerB, {
    item_id: aItem, date: '2027-02-08',
  })), isRlsViolation, 'daily_checklist: B inserts an entry referencing A private item');
  await assert.rejects(accountB(db, (tx) => tx.query('update public.daily_checklist set item_id = $1 where id = $2',
    [aItem, bEntry])), isRlsViolation, 'daily_checklist: B updates an entry to reference A private item');
  await accountB(db, async (tx) => {
    const created = await insertLegacy(tx, 'daily_checklist', ownerB, { item_id: shared, date: '2027-02-09' });
    assert.equal(created.user_id, ownerB, 'daily_checklist: B can record a public checklist item');
    assert.equal((await tx.query('delete from public.daily_checklist where id = $1', [created.id])).affectedRows, 1);
  });
}

async function verifyChecklistUpgrade(db, { oldItemA, ownItemB, oldEntryB }) {
  const legacyReference = {
    code: '23503',
    message: 'legacy checklist ownership requires reconciliation',
  };
  await assert.rejects(accountA(db, (tx) => tx.query('delete from public.checklist_items where id = $1',
    [oldItemA.id])), legacyReference);
  await assert.rejects(accountA(db, (tx) => deleteAccount(tx, ownerA, true)), legacyReference);

  const [before] = (await accountB(db, (tx) => tx.query(
    'select id, user_id, item_id, date::text, note, completed from public.daily_checklist where id = $1',
    [oldEntryB.id],
  ))).rows;
  assert.deepEqual(before, {
    id: oldEntryB.id, user_id: ownerB, item_id: oldItemA.id,
    date: '2026-03-21', note: 'Older fixture note', completed: true,
  });
  assert.equal((await accountB(db, (tx) => tx.query('update public.daily_checklist set item_id = $1 where id = $2',
    [ownItemB.id, oldEntryB.id]))).affectedRows, 1);
  assert.equal((await accountA(db, (tx) => tx.query('delete from public.checklist_items where id = $1',
    [oldItemA.id]))).affectedRows, 1);
  const after = await accountB(db, (tx) => archive(tx, ownerB));
  assert.deepEqual(after.daily_checklist.map(({ id, user_id, item_id, date, note, completed }) => ({
    id, user_id, item_id, date, note, completed,
  })), [{ ...before, item_id: ownItemB.id }]);
  console.log('Legacy cross-account checklist survives blocked deletion and owner repair');
}


async function verifyRpcPolicies(db) {
  const opA = operation(1, { text: 'Fixture A' });
  const opB = operation(1, { text: 'Fixture B' });
  const [a] = await accountA(db, (tx) => apply(tx, ownerA, [opA]));
  const [b] = await accountB(db, (tx) => apply(tx, ownerB, [opB]));
  assert.equal(a.status, 'applied');
  assert.equal(b.status, 'applied');
  assert.deepEqual(await accountA(db, (tx) => apply(tx, ownerA, [opA])), [a]);
  assert.deepEqual(await accountB(db, (tx) => apply(tx, ownerB, [opB])), [b]);
  assert.deepEqual(await accountA(db, (tx) => changes(tx, ownerA)), [a.record]);
  assert.deepEqual(await accountB(db, (tx) => changes(tx, ownerB)), [b.record]);
  const { rows } = await accountA(db, (tx) =>
    tx.query('select user_id, value from public.private_records'));
  assert.deepEqual(rows, [{ user_id: ownerA, value: opA.value }]);
  assert.equal(await asUser(db, ownerA, sessionB, (tx) =>
    scalar(tx, 'select count(*)::int as value from public.private_records')), 0);

  const edit = operation(2, { text: 'Fixture A updated' }, 1);
  const [updated] = await accountA(db, (tx) => apply(tx, ownerA, [edit]));
  assert.deepEqual(updated.record.value, edit.value);
  assert.equal(updated.record.version, 2);
  const [removed] = await accountA(db, (tx) => apply(tx, ownerA, [operation(3, null, 2, true)]));
  assert.equal(removed.record.deleted, true);
  assert.equal(removed.record.version, 3);
  assert.deepEqual(await accountA(db, (tx) => changes(tx, ownerA)), [removed.record]);
  assert.deepEqual(await accountB(db, (tx) => changes(tx, ownerB)), [b.record]);

  const expectedDenied = { code: '42501' };
  const access = [
    (tx) => changes(tx, ownerA),
    (tx) => apply(tx, ownerA, [opA]),
    (tx) => archive(tx, ownerA),
    (tx) => deleteAccount(tx, ownerA, true),
  ];
  for (const execute of access) {
    await assert.rejects(accountB(db, execute), expectedDenied);
    await assert.rejects(anon(db, execute), expectedDenied);
    await assert.rejects(asUser(db, ownerA, sessionB, execute), { code: '28000' });
  }

  for (const [asRole, query] of [
    [anon, 'select * from public.private_records'],
    [accountA, "insert into public.private_records(user_id,key,value,version,deleted) values (auth.uid(), 'direct', 'null', 1, true)"],
    [accountA, "update public.private_records set value = 'null'"],
    [accountA, 'delete from public.private_records'],
    [anon, 'select * from teman_private.receipts'],
    [accountA, 'select * from teman_private.receipts'],
    [accountA, "insert into teman_private.receipts values (auth.uid(), gen_random_uuid(), decode('00', 'hex'), '{}')"],
    [accountA, 'update teman_private.receipts set response = response'],
    [accountA, 'delete from teman_private.receipts'],
  ]) await assert.rejects(asRole(db, (tx) => tx.query(query)), expectedDenied);

  const rights = await accountA(db, (tx) => scalar(tx, `
    select json_build_object(
      'schemaAccess', has_schema_privilege(current_user, 'teman_private', 'USAGE'),
      'receiptAccess', has_table_privilege(current_user, (
        select c.oid from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'teman_private' and c.relname = 'receipts'
      ), 'SELECT,INSERT,UPDATE,DELETE')
    ) as value
  `));
  assert.deepEqual(rights, { schemaAccess: false, receiptAccess: false });
  return b;
}

export async function runRlsCheck() {
  const db = await PGlite.create();
  try {
    await bootstrap(db, { legacyApiGrants: true });
    await migrate(db);
    await seedIdentities(db);
    await assertRlsInventory(db);
    await db.exec('alter table public.daily_status disable row level security');
    await assert.rejects(assertRlsInventory(db), /public\.daily_status: RLS disabled/);
    await db.exec('alter table public.daily_status enable row level security');
    console.log('Catalog check detects disabled RLS on a single table');

    const roles = await db.query(`
      select rolname, rolsuper, rolbypassrls from pg_roles where rolname in ('anon', 'authenticated') order by rolname
    `);
    assert.deepEqual(roles.rows, [
      { rolname: 'anon', rolsuper: false, rolbypassrls: false },
      { rolname: 'authenticated', rolsuper: false, rolbypassrls: false },
    ]);
    assert.equal(await accountA(db, (tx) => scalar(tx, 'select current_user as value')), 'authenticated');
    // The signup trigger seeds profiles, so remove test rows to exercise INSERT through RLS too.
    await db.exec('delete from public.profiles');
    const saved = await verifyLegacyPolicies(db);
    console.log('Owner and anonymous CRUD boundaries and exports passed for ' + legacyTables.length + ' legacy tables');

    await db.exec('create policy fixture_unrestricted_read on public.daily_status for select to authenticated using (true)');
    await assert.rejects(assertVisibleRows(db, 'daily_status', saved.get('daily_status')), /authenticated row visibility/);
    await db.exec('drop policy fixture_unrestricted_read on public.daily_status');
    await assertVisibleRows(db, 'daily_status', saved.get('daily_status'));
    await db.exec('create policy fixture_unrestricted_delete on public.daily_status for delete to anon using (true)');
    await assert.rejects(assertAnonymousWritesBlocked(db, 'daily_status'), /anonymous delete/);
    await db.exec('drop policy fixture_unrestricted_delete on public.daily_status');
    await assertAnonymousWritesBlocked(db, 'daily_status');
    console.log('Behavior check detects a permissive policy even when RLS is enabled');

    await verifyChecklistOwnership(db, saved);
    console.log('Daily checklist preserves owner boundaries while allowing public items');

    const quote = await scalar(db, `insert into public.quotes(text_id,text_en,source)
      values ('Sintetis','Synthetic','Fixture') returning id as value`);
    assert.equal(await anon(db, (tx) => scalar(tx, 'select id as value from public.quotes')), quote);
    await assert.rejects(accountA(db, (tx) => tx.query("insert into public.quotes(text_id,text_en,source) values ('x','x','x')")),
      isRlsViolation);
    assert.equal((await accountB(db, (tx) => tx.query('delete from public.quotes where id = $1', [quote]))).affectedRows, 0);

    const b = await verifyRpcPolicies(db);
    assert.equal(await accountA(db, (tx) => deleteAccount(tx, ownerA, false)), false);
    assert.equal(await accountA(db, (tx) => deleteAccount(tx, ownerA, true)), true);
    const remaining = await accountB(db, (tx) => archive(tx, ownerB));
    for (const [table] of legacyTables) {
      assert.deepEqual(remaining[table].map(({ id, user_id }) => ({ id, user_id })), [saved.get(table).get(ownerB)],
        table + ': account deletion leaves B intact');
      const countA = await scalar(db, `select count(*)::int as value from public.${table} where user_id = $1`, [ownerA]);
      assert.equal(countA, 0, table + ': confirmed account deletion removes A');
    }
    assert.deepEqual(await accountB(db, (tx) => changes(tx, ownerB)), [b.record]);
    assert.equal(await scalar(db, 'select count(*)::int as value from teman_private.receipts where user_id = $1', [ownerA]), 0);
    assert.equal(await scalar(db, 'select count(*)::int as value from teman_private.receipts where user_id = $1', [ownerB]), 1);
    await assert.rejects(accountA(db, (tx) => changes(tx, ownerA)), { code: '28000' });
    console.log('RPC scope, receipt restrictions, session revocation and deletion passed across all owner tables');

    console.log('RLS guard check passed in PostgreSQL: ' + expectedTables.length + ' tables');
  } finally {
    await db.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await freshInstall();
    await restoreAndDelete(await upgradeAndBackup());
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
