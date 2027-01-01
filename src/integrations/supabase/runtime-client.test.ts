import { it, expect, vi } from 'vitest';

it('allows the guest store to load without a backend or any network attempt', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  try {
    const client = await import('./runtime-client');
    expect(client.hasBackend).toBe(false);
    expect(client.supabase).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
