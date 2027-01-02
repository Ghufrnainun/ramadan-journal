import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { getOwnerLegacyLocal } from '@/lib/offline-sync';
import { PrivateStoreError, type PrivateRemote, type PrivateSyncResult } from './types';
import { toJson, validChange } from './validation';

type PrivateDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Functions'> & {
    Functions: {
      private_apply: { Args: { p_owner: string; p_operations: Json }; Returns: Json };
      private_changes: { Args: { p_owner: string; p_after: string | null; p_limit: number }; Returns: Json };
      private_legacy: { Args: { p_owner: string }; Returns: Json };
      private_delete_account: { Args: { p_owner: string; p_confirmed: boolean }; Returns: boolean };
    };
  };
};

const PAGE_SIZE = 200;

export function supabasePrivateRemote(supabase: SupabaseClient<Database>): PrivateRemote {
  const client = supabase as unknown as SupabaseClient<PrivateDatabase>;
  return {
    verify: async (userId) => {
      const { data: { user }, error } = await client.auth.getUser();
      if (error) {
        if (!error.status || error.status >= 500 || error.status === 429) throw new PrivateStoreError('unavailable');
        throw new PrivateStoreError('session');
      }
      if (!user || user.id !== userId) throw new PrivateStoreError('session');
    },
    apply: async (userId, operations) => {
      const { data, error, status } = await client.rpc('private_apply', {
        p_owner: userId, p_operations: toJson(operations),
      }).abortSignal(AbortSignal.timeout(15_000));
      if (error) throw rpcError(error.code, status);
      if (!Array.isArray(data)) throw new PrivateStoreError('response');
      // The store validates each acknowledgement against its submitted operation.
      return data as unknown as PrivateSyncResult[];
    },
    changes: async (userId) => {
      const records: Awaited<ReturnType<PrivateRemote['changes']>> = [];
      let after: string | null = null;
      while (true) {
        const { data, error, status } = await client.rpc('private_changes', {
          p_owner: userId, p_after: after, p_limit: PAGE_SIZE,
        }).abortSignal(AbortSignal.timeout(15_000));
        if (error) throw rpcError(error.code, status);
        const page: unknown = data;
        if (!Array.isArray(page) || page.length > PAGE_SIZE || !page.every(validChange)) {
          throw new PrivateStoreError('response');
        }
        for (const record of page) {
          if (after !== null && !keyFollows(after, record.key)) throw new PrivateStoreError('response');
          after = record.key;
          records.push(record);
        }
        if (page.length < PAGE_SIZE) return records;
      }
    },
    legacy: async (userId) => {
      const { data, error, status } = await client.rpc('private_legacy', {
        p_owner: userId,
      }).abortSignal(AbortSignal.timeout(15_000));
      if (error) throw rpcError(error.code, status);
      if (!data || Array.isArray(data) || typeof data !== 'object') throw new PrivateStoreError('response');
      const archive: Awaited<ReturnType<PrivateRemote['legacy']>> = {};
      for (const [table, rows] of Object.entries(data)) {
        if (!Array.isArray(rows)) throw new PrivateStoreError('response');
        archive[table] = rows;
      }
      const local = getOwnerLegacyLocal(userId);
      return { ...archive, deviceCache: [toJson(local.cache)], devicePending: toJson(local.pending) as Json[] };
    },
    deleteAccount: async (userId) => {
      const { data, error, status } = await client.rpc('private_delete_account', {
        p_owner: userId, p_confirmed: true,
      }).abortSignal(AbortSignal.timeout(15_000));
      if (error?.code === '23503') throw new PrivateStoreError('deletion-blocked');
      if (error) throw rpcError(error.code, status);
      if (data !== true) throw new PrivateStoreError('response');
    },
  };
}

function rpcError(code: string, status: number) {
  if (status === 401 || code === '28000' || code === 'PGRST301') return new PrivateStoreError('session');
  if (status === 403 || code === '42501') return new PrivateStoreError('forbidden');
  if (code === '22023' || code === '22P02') return new PrivateStoreError('invalid');
  return new PrivateStoreError('unavailable');
}
const encoder = new TextEncoder();

// The RPC sorts keys using PostgreSQL's C collation over UTF-8 bytes.
function keyFollows(previous: string, next: string): boolean {
  const left = encoder.encode(previous);
  const right = encoder.encode(next);
  for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
    if (left[index] !== right[index]) return left[index] < right[index];
  }
  return left.length < right.length;
}
