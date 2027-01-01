import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { setupGlobalErrorTelemetry, trackBootError } from '@/lib/telemetry';

const root = createRoot(document.getElementById('root')!);
setupGlobalErrorTelemetry();

async function start() {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    // The public configuration is optional. Never delay the guest path indefinitely.
    try {
      const response = await fetch('/app-public-config.json', {
        cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(3000),
      });
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        window.__APP_PUBLIC_CONFIG__ = await response.json();
      }
    } catch {
      // A cold offline start has no runtime backend.
    }
  }
  const { default: App } = await import('./App');
  root.render(<React.StrictMode><App /></React.StrictMode>);
}

void start().catch(error => {
  trackBootError(error);
  root.render(<p role="alert">Aplikasi gagal dimuat. Muat ulang saat terhubung kembali.</p>);
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(trackBootError);
  });
}
