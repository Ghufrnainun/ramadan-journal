import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './useAuth';

const mock = vi.hoisted(() => {
  const cached = { user: { id: 'a' }, access_token: 'synthetic' };
  const auth = {
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
    getSession: vi.fn(async () => ({ data: { session: cached } })),
    getUser: vi.fn(),
  };
  return { auth };
});
vi.mock('@/integrations/supabase/runtime-client', () => ({ supabase: { auth: mock.auth } }));

function Binding() {
  const { isLoading, user } = useAuth();
  return <p>{isLoading ? 'loading' : user?.id ?? 'guest'}</p>;
}

it('waits for a verified owner and rejects a cached session for a different user', async () => {
  let resolve: (result: unknown) => void;
  mock.auth.getUser.mockImplementation(() => new Promise(done => { resolve = done; }));
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const app = createRoot(container);
  try {
    await act(async () => app.render(<AuthProvider><Binding /></AuthProvider>));
    expect(mock.auth.getUser).toHaveBeenCalledWith('synthetic');
    expect(container.textContent).toBe('loading');
    await act(async () => resolve({ data: { user: { id: 'b' } }, error: null }));
    expect(container.textContent).toBe('guest');
  } finally {
    act(() => app.unmount());
    vi.unstubAllGlobals();
  }
});
