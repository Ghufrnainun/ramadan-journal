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
  signOut: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/runtime-client', () => ({
  supabase: {
    auth: {
      getSession: sdk.getSession,
      getUser: sdk.getUser,
      signOut: sdk.signOut,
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
  vi.stubGlobal('navigator', { onLine: false });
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

it('keeps a failed sign-out explicit and ignores a late verification from before sign-out', async () => {
  const cached = { access_token: 'a', user: { id: 'a' } };
  sdk.getSession.mockResolvedValue({ data: { session: cached } });
  sdk.getUser.mockResolvedValue({ data: { user: { id: 'a' } } });
  sdk.signOut.mockResolvedValueOnce({ error: new Error('unavailable') }).mockResolvedValueOnce({ error: null });
  let auth: ReturnType<typeof useAuth>;
  function Probe() {
    auth = useAuth();
    return <span>{auth.user?.id ?? (auth.privateStore ? 'guest' : 'loading')}</span>;
  }
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', { onLine: false });
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
    expect(container.textContent).toBe('a');
    const before = auth!.privateStore;
    sdk.getUser.mockRejectedValue(new Error('offline'));
    await act(async () => { await expect(auth.signOut()).rejects.toMatchObject({ code: 'logout-failed' }); });
    expect(container.textContent).toBe('a');
    expect(auth!.privateStore).toBe(before);
    await expect(before!.list()).resolves.toBeInstanceOf(Array);

    let finish: (value: unknown) => void;
    sdk.getUser.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    await act(async () => sdk.listener('TOKEN_REFRESHED', cached));
    await act(async () => { await auth.signOut(); });
    expect(container.textContent).toBe('guest');
    await act(async () => finish({ data: { user: { id: 'a' } } }));
    expect(container.textContent).toBe('guest');
    await expect(before!.list()).rejects.toMatchObject({ code: 'inactive' });
    expect(sdk.signOut).toHaveBeenLastCalledWith({ scope: 'local' });
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('closes access on a rejected session without erasing pending writes', async () => {
  const cached = { access_token: 'c', user: { id: 'c' } };
  sdk.getSession.mockResolvedValue({ data: { session: cached } });
  sdk.getUser.mockImplementation(async (token: string) => token
    ? { data: { user: { id: 'c' } } }
    : { data: { user: null }, error: { status: 401 } });
  let auth: ReturnType<typeof useAuth>;
  function Probe() {
    auth = useAuth();
    return <span>{auth.user?.id ?? (auth.privateStore ? 'guest' : 'loading')}</span>;
  }
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const network = { onLine: false };
  vi.stubGlobal('navigator', network);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
    const before = auth!.privateStore!;
    await before.put('private', 'only c');
    network.onLine = true;
    await act(async () => { await before.sync().catch(() => {}); });
    expect(container.textContent).toBe('guest');
    await expect(before.list()).rejects.toMatchObject({ code: 'inactive' });
    expect(await auth!.privateStore?.read('private')).toBeNull();
    network.onLine = false;
    await act(async () => sdk.listener('SIGNED_IN', cached));
    expect((await auth!.privateStore?.read('private'))?.value).toBe('only c');
    expect((await auth!.privateStore?.status())?.pending).toBe(1);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
