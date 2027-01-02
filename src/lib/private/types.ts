import type { Json } from '@/integrations/supabase/types';

export type PrivateOwner = { kind: 'guest' } | { kind: 'account'; userId: string };

export type PrivateErrorCode =
  | 'invalid' | 'storage' | 'quota' | 'corrupt' | 'inactive' | 'stale'
  | 'deletion-blocked' | 'session' | 'forbidden' | 'offline' | 'unavailable' | 'response';

export class PrivateStoreError extends Error {
  constructor(readonly code: PrivateErrorCode, readonly retryAfterMs?: number) {
    super(code);
    this.name = 'PrivateStoreError';
  }
}

export interface PrivateRecord<T = Json> {
  key: string;
  value: T;
  version: number;
  updatedAt: string;
}

export interface PrivateChange extends PrivateRecord {
  deleted: boolean;
}

export interface PrivateOperation {
  id: string;
  key: string;
  value: Json;
  deleted: boolean;
  baseVersion: number;
  createdAt: string;
}

export interface PrivateConflict {
  operationId: string;
  key: string;
  local: PrivateOperation;
  remote: PrivateChange | null;
}

export interface PendingOperation extends PrivateOperation {
  attempts: number;
  nextAttemptAt: number;
  error: PrivateErrorCode | null;
}

export interface PrivateSyncResult {
  id: string;
  status: 'applied' | 'conflict';
  record: PrivateChange | null;
}

export interface PrivateLegacyArchive {
  [table: string]: Json[];
}

export interface PrivateRemote {
  verify(userId: string): Promise<void>;
  apply(userId: string, operations: PrivateOperation[]): Promise<PrivateSyncResult[]>;
  changes(userId: string): Promise<PrivateChange[]>;
  legacy(userId: string): Promise<PrivateLegacyArchive>;
  deleteAccount(userId: string): Promise<void>;
}

export interface PrivateExport {
  schemaVersion: 1;
  exportedAt: string;
  records: PrivateRecord[];
  conflicts: PrivateConflict[];
  pending: PendingOperation[];
  legacy: PrivateLegacyArchive;
}

export interface PrivateStatus {
  state: 'local' | 'pending' | 'synced' | 'failed' | 'conflict';
  pending: number;
  failed: number;
  conflicts: number;
  error: PrivateErrorCode | null;
  nextSyncAt: number | null;
}

export type PrivateEdit = { key: string; expectedVersion: number | null } &
  ({ value: unknown } | { remove: true });

export interface PrivateStore {
  readonly owner: PrivateOwner;
  read<T = Json>(key: string): Promise<PrivateRecord<T> | null>;
  list<T = Json>(prefix?: string): Promise<PrivateRecord<T>[]>;
  put(key: string, value: unknown, expectedVersion?: number | null): Promise<void>;
  remove(key: string, expectedVersion?: number | null): Promise<void>;
  snapshot(): Promise<{
    origin: string | undefined;
    records: PrivateRecord[];
    conflicts: PrivateConflict[];
    status: PrivateStatus;
  }>;
  edit(changes: readonly PrivateEdit[], expectedOrigin?: string): Promise<(() => Promise<void>) | null>;
  export(): Promise<PrivateExport>;
  legacy(): Promise<PrivateLegacyArchive>;
  importGuest(confirmed: boolean): Promise<number>;
  status(): Promise<PrivateStatus>;
  sync(): Promise<void>;
  retry(): Promise<void>;
  conflicts(): Promise<PrivateConflict[]>;
  resolve(operationId: string, choice: 'local' | 'remote', expectedRemote?: PrivateChange | null): Promise<void>;
  subscribe(handler: () => void): () => void;
  clearLocal(confirmed: boolean): Promise<void>;
  deleteAccount(confirmed: boolean): Promise<{ deleted: boolean; retention: 'unverified' }>;
}