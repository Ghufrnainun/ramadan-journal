import type { PendingOperation, PrivateChange, PrivateConflict, PrivateErrorCode, PrivateOperation } from './types';
import { PrivateStoreError } from './types';
import { toJson, validChange, validInstant, validKey, validVersion } from './validation';

const STORE = 'owners';

export interface OwnerData {
  schemaVersion: 1;
  origin: string;
  synchronized: boolean;
  syncError: PrivateErrorCode | null;
  syncAttempts: number;
  lastSyncId?: string;
  syncAfter: number;
  records: PrivateChange[];
  pending: PendingOperation[];
  conflicts: PrivateConflict[];
  imported: string[];
}

export function emptyOwner(): OwnerData {
  return {
    schemaVersion: 1, origin: crypto.randomUUID(), synchronized: false, syncError: null, syncAttempts: 0, syncAfter: 0,
    records: [], pending: [], conflicts: [], imported: [],
  };
}

function storageError(error: unknown): PrivateStoreError {
  if (error instanceof PrivateStoreError) return error;
  return new PrivateStoreError(
    error instanceof DOMException && error.name === 'QuotaExceededError' ? 'quota' : 'storage',
  );
}

// Opening per transaction lets previous clients close promptly when a new schema opens.
function open(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onblocked = () => {
      blocked = true;
      reject(new PrivateStoreError('storage'));
    };
    request.onerror = () => reject(storageError(request.error));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      if (blocked) db.close();
      else resolve(db);
    };
  });
}

export async function withOwner<T>(
  databaseName: string,
  ownerKey: string,
  canAccess: () => void,
  mode: IDBTransactionMode,
  update: (data: OwnerData, guest: OwnerData | undefined, persistedOrigin: string | undefined) => T,
  includeGuest = false,
): Promise<T> {
  canAccess();
  let db: IDBDatabase | undefined;
  try {
    db = await open(databaseName);
    canAccess();
    const database = db;
    const result = await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      let output: T;
      let failure: unknown;
      const objectStore = transaction.objectStore(STORE);
      const request = objectStore.get(ownerKey);
      const guestRequest = includeGuest ? objectStore.get('guest') : undefined;

      function run() {
        try {
          canAccess();
          const owner = decodeOwner(request.result);
          const guest = guestRequest && decodeOwner(guestRequest.result);
          output = update(owner, guest, request.result === undefined ? undefined : owner.origin);
          if (mode === 'readwrite') objectStore.put(owner, ownerKey);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      }

      if (guestRequest) guestRequest.onsuccess = run;
      else request.onsuccess = run;

      transaction.oncomplete = () => resolve(output);
      transaction.onabort = () => reject(storageError(failure ?? transaction.error));
    });
    canAccess();
    return result;
  } catch (error) {
    throw storageError(error);
  } finally {
    db?.close();
  }
}

function decodeOwner(value: unknown): OwnerData {
  if (value === undefined) return emptyOwner();
  if (typeof value !== 'object' || value === null) throw new PrivateStoreError('corrupt');
  const data = value as Partial<OwnerData>;
  if (data.schemaVersion !== 1 || typeof data.origin !== 'string'
    || typeof data.synchronized !== 'boolean' || !validError(data.syncError)
    || !validVersion(data.syncAttempts) || !validVersion(data.syncAfter)
    || (data.lastSyncId !== undefined && typeof data.lastSyncId !== 'string')
    || !Array.isArray(data.records) || !data.records.every(validChange)
    || !Array.isArray(data.pending) || !data.pending.every(validPending)
    || !Array.isArray(data.conflicts) || !data.conflicts.every(validConflict)
    || !Array.isArray(data.imported) || !data.imported.every((item) => typeof item === 'string')) {
    throw new PrivateStoreError('corrupt');
  }
  return data as OwnerData;
}

const errors = new Set<unknown>([
  null, 'invalid', 'storage', 'quota', 'corrupt', 'inactive', 'stale',
  'deletion-blocked', 'session', 'forbidden', 'offline', 'unavailable', 'response',
]);

function validError(value: unknown) {
  return errors.has(value);
}

function validOperation(value: unknown): value is PrivateOperation {
  if (!value || typeof value !== 'object') return false;
  const op = value as Partial<PrivateOperation>;
  if (typeof op.id !== 'string' || !validKey(op.key) || !validVersion(op.baseVersion)
    || !validInstant(op.createdAt) || typeof op.deleted !== 'boolean') return false;
  try {
    return op.deleted ? op.value === null : toJson(op.value) !== undefined;
  } catch {
    return false;
  }
}

function validPending(value: unknown): value is PendingOperation {
  if (!validOperation(value)) return false;
  const op = value as Partial<PendingOperation>;
  return validVersion(op.attempts) && validVersion(op.nextAttemptAt) && validError(op.error);
}

function validConflict(value: unknown): value is PrivateConflict {
  if (!value || typeof value !== 'object') return false;
  const conflict = value as Partial<PrivateConflict>;
  return validOperation(conflict.local) && conflict.operationId === conflict.local.id
    && conflict.key === conflict.local.key && (conflict.remote === null
    || (validChange(conflict.remote) && conflict.remote.key === conflict.key));
}
