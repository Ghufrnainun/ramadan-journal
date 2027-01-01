import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from '@/components/ui/toaster';
import AppErrorBoundary from '@/components/AppErrorBoundary';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { deriveAppState, getRedirectTarget } from '@/lib/app-state';
import { dictionaries } from '@/i18n';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const JourneyPage = lazy(() => import('./pages/JourneyPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const paths = ['/dashboard', '/tracker', '/reflection', '/goals', '/stats', '/calendar',
  '/settings', '/bookmarks', '/quran'];

function ApplicationRoutes() {
  const { user, isLoading, privateStore } = useAuth();
  const path = useLocation().pathname;
  const state = deriveAppState({
    authResolved: !isLoading, userId: user?.id ?? null, profileResolved: !!privateStore, setupCompletedAt: null,
  });
  if (state === 'loading' || !privateStore) return <p role="status">{dictionaries.id.common.loading}</p>;
  const redirect = getRedirectTarget(state, path);
  if (redirect) return <Navigate replace to={redirect} />;
  return <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/auth" element={<AuthPage />} />
    {paths.map(route => <Route key={route} path={route}
      element={<JourneyPage key={(user?.id ?? 'guest') + route} store={privateStore} />} />)}
    <Route path="*" element={<NotFound />} />
  </Routes>;
}

export default function App() {
  return <AppErrorBoundary>
    <AuthProvider>
      <MotionConfig reducedMotion="user">
        <Toaster />
        <BrowserRouter>
          <Suspense fallback={<p role="status">{dictionaries.id.common.loading}</p>}>
            <ApplicationRoutes />
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </AuthProvider>
  </AppErrorBoundary>;
}
