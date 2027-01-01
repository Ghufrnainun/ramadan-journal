import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

declare global {
  interface Window {
    __APP_PUBLIC_CONFIG__?: {
      supabaseUrl?: string;
      supabaseAnonKey?: string;
    };
  }
}

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const envKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

const winUrl = typeof window !== 'undefined' ? window.__APP_PUBLIC_CONFIG__?.supabaseUrl : undefined;
const winKey = typeof window !== 'undefined' ? window.__APP_PUBLIC_CONFIG__?.supabaseAnonKey : undefined;

const url = envUrl && envKey ? envUrl : winUrl;
const key = envUrl && envKey ? envKey : winKey;

function validEndpoint(value: string) {
  try {
    const parsed = new URL(value);
    return !parsed.username && !parsed.password && !parsed.search && !parsed.hash &&
      (parsed.protocol === 'https:' || (parsed.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)));
  } catch {
    return false;
  }
}

export const hasBackend = Boolean(url && validEndpoint(url) && typeof key === 'string' && key.trim());

// Missing runtime configuration must never block on-device records.
export const supabase = hasBackend ? createClient<Database>(url, key, {
  global: {
    fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(15_000) }),
  },
  auth: { persistSession: true, autoRefreshToken: true },
}) : null;
