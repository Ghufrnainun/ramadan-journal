import type { Json } from '@/integrations/supabase/types';
import { PrivateStoreError, type PrivateChange } from './types';

export function validKey(key: unknown): key is string {
  return typeof key === 'string' && !!key.trim() && key.length <= 200 && !key.includes('\u0000');
}

export function validInstant(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
}

export function validVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function toJson(value: unknown): Json {
  try {
    return JSON.parse(JSON.stringify(value, (_key, field: unknown) => {
      if (field === undefined || typeof field === 'function' || typeof field === 'symbol'
        || (typeof field === 'number' && !Number.isFinite(field))) {
        throw new PrivateStoreError('invalid');
      }
      return field;
    })) as Json;
  } catch {
    throw new PrivateStoreError('invalid');
  }
}

export function validChange(value: unknown): value is PrivateChange {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<PrivateChange>;
  if (!validKey(record.key) || !validVersion(record.version) || record.version === 0
    || !validInstant(record.updatedAt) || typeof record.deleted !== 'boolean') return false;
  try {
    return record.deleted ? record.value === null : toJson(record.value) !== undefined;
  } catch {
    return false;
  }
}