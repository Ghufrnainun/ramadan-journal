// The build injects only public, immutable shell assets and index.html.
const manifest = self.__WB_MANIFEST;
const assets = new Set(manifest.map(entry => new URL(entry.url, self.registration.scope).href));
const index = new URL('index.html', self.registration.scope).href;
const prefix = 'teman-ramadhan-shell-';
const version = crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(manifest)))
  .then(bytes => prefix + Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join(''));

const shellTypes = {
  html: ['text/html'], js: ['text/javascript', 'application/javascript'], css: ['text/css'],
  woff2: ['font/woff2'], webmanifest: ['application/manifest+json', 'application/json'],
  svg: ['image/svg+xml'], png: ['image/png'], ico: ['image/x-icon', 'image/vnd.microsoft.icon'],
};

function cacheable(url, response) {
  if (!response || response.status !== 200 || /no-store|private/i.test(response.headers.get('cache-control') ?? '')) {
    return false;
  }
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  return shellTypes[new URL(url).pathname.split('.').pop()]?.includes(type);
}

self.addEventListener('install', event => {
  // A failed update must leave the previous, complete shell available.
  event.waitUntil((async () => {
    const key = await version;
    const existing = (await caches.keys()).includes(key);
    const cache = await caches.open(key);
    const results = await Promise.allSettled([...assets].map(async url => {
      if (existing && cacheable(url, await cache.match(url))) return;
      const response = await fetch(url, { cache: 'reload', credentials: 'omit', redirect: 'error' });
      if (!cacheable(url, response)) throw new Error('uncacheable shell response');
      await cache.put(url, response);
    }));
    const failure = results.find(result => result.status === 'rejected');
    if (failure) {
      // Finish all writes first. A worker-only update can share the active cache.
      if (!existing) await caches.delete(key);
      throw failure.reason;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const current = await version;
    for (const key of await caches.keys()) {
      if (key !== current && (key.startsWith(prefix) || /^myramadhanku-(static|runtime)-/.test(key)
        || key === 'workbox-precache-v2-' + self.registration.scope)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

const pages = new Set(['/', '/dashboard', '/quran', '/bookmarks', '/tracker', '/reflection',
  '/settings', '/auth', '/goals', '/calendar', '/stats', '/onboarding', '/demo']);

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.cache === 'no-store' || url.origin !== self.location.origin ||
      request.headers.has('authorization')) return;
  const navigate = request.mode === 'navigate' && pages.has(url.pathname);
  if (!navigate && !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(await version);
    return await cache.match(navigate ? index : url.href) || fetch(request);
  })());
});
