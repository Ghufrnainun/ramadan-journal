import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/runtime-client';
import { createPrivateStore, type PrivateStore } from '@/lib/private';
import { supabasePrivateRemote } from '@/lib/private/supabase';
import { clearOwnerLegacyLocal } from '@/lib/offline-sync';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  privateStore: PrivateStore | null;
  signOut: () => Promise<void>;
}

interface OwnerBinding {
  active: boolean;
  userId: string | null;
  store: PrivateStore;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const client = supabase;
const remote = client ? supabasePrivateRemote(client) : undefined;
async function verifiedSession(session: Session | null) {
  if (!session?.access_token || !session.user?.id || !client) return null;
  try {
    const { data, error } = await client.auth.getUser(session.access_token);
    return !error && data.user?.id === session.user.id ? { ...session, user: data.user } : null;
  } catch {
    return null;
  }
}

const initialAuth = { user: null, session: null, isLoading: true, privateStore: null };

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [auth, setAuth] = useState<Omit<AuthContextType, 'signOut'>>(initialAuth);
  const current = useRef<OwnerBinding | null>(null);
  const version = useRef(0);

  const adopt = useCallback((session: Session | null) => {
    const user = session?.user ?? null;
    const userId = user?.id ?? null;
    if (!current.current?.active || current.current.userId !== userId) {
      if (current.current) current.current.active = false;
      const access = { active: true };
      const store = createPrivateStore({
        owner: userId ? { kind: 'account', userId } : { kind: 'guest' },
        remote,
        canAccess: () => access.active,
        onSessionRejected: () => {
          if (current.current?.store === store && current.current.active) {
            version.current += 1;
            adopt(null);
          }
        },
        afterAccountDeletion: userId ? async () => {
          try {
            clearOwnerLegacyLocal(userId);
          } finally {
            // An old request completing after a switch must leave the new owner signed in.
            if (current.current?.store === store) {
              version.current += 1;
              adopt(null);
              await client?.auth.signOut({ scope: 'local' });
            }
          }
        } : undefined,
      });
      current.current = {
        userId,
        store,
        get active() { return access.active; },
        set active(value) { access.active = value; },
      };
    }
    setAuth({ user, session, isLoading: false, privateStore: current.current.store });
  }, []);

  useEffect(() => {
    let mounted = true;
    function apply(session: Session | null) {
      if (!mounted) return;
      if (!session?.user?.id) {
        adopt(null);
        return;
      }
      if (current.current && current.current.userId !== session.user.id) {
        current.current.active = false;
        setAuth(initialAuth);
      }
      const request = version.current;
      void verifiedSession(session).then(verified => {
        if (mounted && request === version.current) adopt(verified);
      });
    }

    const subscription = client?.auth.onAuthStateChange((_event, session) => {
      version.current += 1;
      apply(session);
    }).data.subscription;

    const initialVersion = version.current;
    if (client) {
      void client.auth.getSession().then(({ data: { session } }) => {
        if (version.current === initialVersion) apply(session);
      }).catch(() => {
        if (version.current === initialVersion) apply(null);
      });
    } else {
      apply(null);
    }

    return () => {
      mounted = false;
      subscription?.unsubscribe();
      if (current.current) current.current.active = false;
    };
  }, [adopt]);

  useEffect(() => {
    const store = auth.privateStore;
    if (store?.owner.kind !== 'account') return;
    let active = true;
    let timer: number | undefined;
    let scheduleVersion = 0;

    function sync() {
      if (!active || !navigator.onLine) return;
      void store?.sync().catch(() => {});
    }

    async function schedule() {
      const version = ++scheduleVersion;
      if (timer !== undefined) window.clearTimeout(timer);
      const status = await store?.status().catch(() => undefined);
      if (!active || version !== scheduleVersion || status?.nextSyncAt == null || !navigator.onLine) return;
      if (status.error && !['offline', 'unavailable', 'response'].includes(status.error)) return;
      const delay = Math.max(250, status.nextSyncAt - Date.now());
      timer = window.setTimeout(sync, Math.min(delay, 2_147_483_647));
    }

    async function refresh() {
      const status = await store?.status().catch(() => undefined);
      if (status?.error === 'forbidden' || status?.error === 'invalid') return;
      sync();
    }

    const unsubscribe = store.subscribe(() => { void schedule(); });
    window.addEventListener('online', sync);
    window.addEventListener('focus', refresh);
    const interval = window.setInterval(refresh, 60_000);
    sync();
    void schedule();
    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(interval);
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('online', sync);
      window.removeEventListener('focus', refresh);
    };
  }, [auth.privateStore, auth.session?.access_token]);

  const signOut = async () => {
    const binding = current.current;
    version.current += 1;
    if (binding) binding.active = false;
    try {
      const result = await client?.auth.signOut({ scope: 'local' });
      if (result?.error) throw result.error;
      if (current.current === binding) adopt(null);
    } catch {
      // A failed local sign-out may leave the SDK session intact.
      if (binding && current.current === binding) binding.active = true;
      throw Object.assign(new Error('logout-failed'), { code: 'logout-failed' });
    }
  };

  return (
    <AuthContext.Provider value={{ ...auth, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};