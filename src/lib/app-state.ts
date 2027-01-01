/**
 * Canonical state machine for app access control.
 *
 * States:
 *   loading            - auth session or profile not yet resolved
 *   guest              - no session, no local setup done
 *   guest_ready        - no session, local setup complete
 *   user_needs_setup   - signed in, setup_completed_at is null
 *   user_ready         - signed in, setup_completed_at is set
 */

export type AppState =
  | 'loading'
  | 'guest'
  | 'guest_ready'
  | 'user_needs_setup'
  | 'user_ready';

export interface AppStateInput {
  /** null = still loading auth */
  authResolved: boolean;
  /** Supabase user id, null if signed out */
  userId: string | null;
  /** Whether the profile has been fetched (local or DB) */
  profileResolved: boolean;
  /** The setup_completed_at value from the resolved profile */
  setupCompletedAt: string | null;
}

/**
 * Pure function - derives canonical state from inputs.
 * No side effects, fully testable.
 */
export function deriveAppState(input: AppStateInput): AppState {
  // Auth not yet resolved
  if (!input.authResolved) return 'loading';

  // Auth resolved but profile not fetched yet
  if (!input.profileResolved) return 'loading';

  const isSetupDone = !!input.setupCompletedAt;

  // Guest (no session)
  if (!input.userId) {
    return isSetupDone ? 'guest_ready' : 'guest';
  }

  // Logged-in user
  return isSetupDone ? 'user_ready' : 'user_needs_setup';
}

/**
 * Given an app state and the current pathname, returns the redirect
 * target or null if the user can stay on the current route.
 */
export function getRedirectTarget(
  state: AppState,
  pathname: string,
): string | null {
  // Never redirect while loading
  if (state === 'loading') return null;

  if (pathname === '/onboarding' || pathname === '/demo') return '/dashboard';
  if (pathname === '/auth' && (state === 'user_needs_setup' || state === 'user_ready')) return '/dashboard';
  return null;
}
