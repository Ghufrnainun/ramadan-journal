import { readdir, readFile } from 'node:fs/promises';

export const ownerA = '00000000-0000-4000-8000-00000000000a';
export const ownerB = '00000000-0000-4000-8000-00000000000b';
export const sessionA = '01000000-0000-4000-8000-00000000000a';
export const sessionB = '01000000-0000-4000-8000-00000000000b';
const migrations = new URL('../../supabase/migrations/', import.meta.url);
export const files = (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort();
export const latest = '20270101000100_private_records.sql';

export async function bootstrap(database, { legacyApiGrants = false } = {}) {
  await database.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
    $$;
    grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  `);
  // Model existing grants before migrators apply explicit changes to access.
  if (legacyApiGrants) {
    await database.exec('alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated');
  }
}

export async function migrate(database, names = files) {
  for (const name of names) {
    try {
      await database.exec(await readFile(new URL(name, migrations), 'utf8'));
    } catch (error) {
      throw new Error(name + ': ' + error.message);
    }
  }
}

export async function asUser(database, userId, sessionId, call) {
  return database.transaction(async (tx) => {
    await tx.exec('set local role ' + (userId ? 'authenticated' : 'anon'));
    await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [
      userId ?? '', JSON.stringify({ session_id: sessionId, sub: userId }),
    ]);
    return call(tx);
  });
}
