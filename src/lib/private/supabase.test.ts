import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/integrations/supabase/types';
import { supabasePrivateRemote } from './supabase';

const firstPage = Array.from({ length: 200 }, (_, index) => row('journal:' + String(index).padStart(3, '0')));
const owner = 'fixture-account';

function row(key: string) {
  return { key, value: { synthetic: true }, version: 1, updatedAt: '2027-02-08T10:00:00Z', deleted: false };
}

function setup(...pages: unknown[][]) {
  const rpc = vi.fn(() => ({ abortSignal: async () => ({ data: pages.shift(), error: null, status: 200 }) }));
  const sdk = { rpc } as unknown as SupabaseClient<Database>;
  return { remote: supabasePrivateRemote(sdk), rpc };
}

describe('private PostgreSQL pagination adapter', () => {
  it('discards the whole result when a short next page repeats an earlier key', async () => {
    const { remote, rpc } = setup(firstPage, [row('journal:050')]);
    await expect(remote.changes(owner)).rejects.toMatchObject({ code: 'response' });
    expect(rpc.mock.calls).toHaveLength(2);
  });

  it('rejects a page with duplicate rows before using its cursor', async () => {
    const { remote, rpc } = setup([row('journal:001'), row('journal:001')]);
    await expect(remote.changes(owner)).rejects.toMatchObject({ code: 'response' });
    expect(rpc.mock.calls).toHaveLength(1);
  });

  it('continues in PostgreSQL UTF-8 order across non-ASCII keys', async () => {
    const { remote } = setup([...firstPage.slice(0, 199), row('\uE000')], [row('\u{1F600}')]);
    const records = await remote.changes(owner);
    expect(records).toHaveLength(201);
    expect(records.slice(-2).map(({ key }) => key)).toEqual(['\uE000', '\u{1F600}']);
  });
});

it('reports an unresolved legacy reference separately from a transient network failure', async () => {
  const rpc = () => ({ abortSignal: async () => ({ error: { code: '23503' }, status: 409 }) });
  const remote = supabasePrivateRemote({ rpc } as unknown as SupabaseClient<Database>);
  await expect(remote.deleteAccount(owner)).rejects.toMatchObject({ code: 'deletion-blocked' });
});
