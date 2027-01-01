import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import type { PrivateStore } from './types';

const sdk = vi.hoisted(() => ({
  listener: (_event: string, _session: unknown) => {},
  unsubscribe: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/runtime-client', () => ({
  supabase: {
    auth: {
      getSession: sdk.getSession,
      getUser: sdk.getUser,
      onAuthStateChange: (listen: typeof sdk.listener) => {
        sdk.listener = listen;
        return { data: { subscription: { unsubscribe: sdk.unsubscribe } } };
      },
    },
    rpc: sdk.rpc,
  },
}));

import 'fake-indexeddb/auto';


it('rejects stale account handles after SDK sign-out, owner switch, and a late session bootstrap', async () => {
  let finishBootstrap: (value: unknown) => void;
  sdk.getSession.mockReturnValue(new Promise((resolve) => { finishBootstrap = resolve; }));
  sdk.getUser.mockImplementation(async (token: string) => ({ data: { user: { id: token } } }));
  const stores = new Map<string, PrivateStore>();
  function Probe() {
    const { user, privateStore } = useAuth();
    if (privateStore) stores.set(user?.id ?? 'guest', privateStore);
    return <span>{user?.id ?? (privateStore ? 'guest' : 'loading')}</span>;
  }
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
    expect(container.textContent).toBe('loading');
    await act(async () => sdk.listener('SIGNED_IN', { access_token: 'a', user: { id: 'a' } }));
    expect(container.textContent).toBe('a');
    const handleA = stores.get('a');
    expect(handleA).toBeDefined();
    await handleA?.put('auth-regression', { text: 'only A' });

    await act(async () => sdk.listener('SIGNED_OUT', null));
    expect(container.textContent).toBe('guest');
    await expect(handleA?.read('auth-regression')).rejects.toMatchObject({ code: 'inactive' });

    await act(async () => {
      sdk.listener('SIGNED_IN', { access_token: 'b', user: { id: 'b' } });
      finishBootstrap!({ data: { session: { user: { id: 'a' } } } });
    });
    expect(container.textContent).toBe('b');
    expect(await stores.get('b')?.list()).toEqual([]);

    await act(async () => sdk.listener('SIGNED_IN', { access_token: 'a', user: { id: 'a' } }));
    expect(container.textContent).toBe('a');
    expect(await stores.get('a')?.read('auth-regression')).toMatchObject({ value: { text: 'only A' } });
    await expect(handleA?.read('auth-regression')).rejects.toMatchObject({ code: 'inactive' });
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
