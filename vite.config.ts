import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { componentTagger } from 'lovable-tagger';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Ensure Vite loads env vars consistently in both dev + preview builds.
  // We explicitly wire the needed VITE_* variables into `define` so they
  // can't end up as `undefined` due to env loading/caching quirks.
  const env = loadEnv(mode, process.cwd(), '');

  return {
    server: {
      host: '127.0.0.1',
      hmr: {
        overlay: false,
      },
    },
    define: {
      // These are public values (publishable/anon); safe to embed in client bundle.
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(
        env.VITE_SUPABASE_URL ?? '',
      ),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(
        env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
      ),
      'import.meta.env.VITE_SUPABASE_PROJECT_ID': JSON.stringify(
        env.VITE_SUPABASE_PROJECT_ID ?? '',
      ),
    },
    plugins: [
      react(),
      mode === 'development' && componentTagger(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'public',
        filename: 'sw.js',
        injectRegister: false,
        manifest: false,
        injectManifest: {
          globPatterns: ['index.html', 'manifest.webmanifest', 'assets/**/*.{js,css,woff2}', 'pwa-*.png', 'icon-*.svg', 'favicon.ico'],
        },
      }),
    ].filter(Boolean),
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
      // Prevent multiple React copies (common cause of "Invalid hook call")
      dedupe: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
      ],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
      ],
    },
  };
});
