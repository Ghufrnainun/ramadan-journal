import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const scope = 'https://test.invalid/';
const prefix = 'teman-ramadhan-shell-';
const manifest = revision => ['index.html', 'assets/app.js', 'assets/app.css', 'assets/icon.svg']
  .map(url => ({ url, revision }));

function worker(entries, stored, fetchPlan = async url => response(url)) {
  const handlers = {};
  const self = {
    skipWaiting: async () => {},
    __WB_MANIFEST: entries,
    location: new URL(scope + 'sw.js'),
    registration: { scope },
    addEventListener: (event, handler) => { handlers[event] = handler; },
    clients: { claim: async () => {} },
  };
  const caches = {
    open: async name => {
      if (!stored.has(name)) stored.set(name, new Map());
      const cache = stored.get(name);
      return {
        put: async (url, value) => {
          if (fetchPlan.failPut?.(url)) throw new Error('Synthetic cache write failed');
          cache.set(String(url), value);
        },
        match: async url => cache.get(String(url)),
      };
    },
    keys: async () => [...stored.keys()],
    delete: async name => stored.delete(name),
  };
  const fetch = (url, options) => fetchPlan(url, options);
  vm.runInNewContext(source, { self, URL, crypto, caches, fetch, TextEncoder, location: self.location });
  return handlers;
}

function response(url, { status = 200, type = mime(url), cacheControl = 'public' } = {}) {
  return new Response(String(url), { status, headers: { 'content-type': type, 'cache-control': cacheControl } });
}

function mime(url) {
  const path = new URL(url).pathname;
  if (path.endsWith('.html')) return 'text/html';
  if (path.endsWith('.js')) return 'text/javascript';
  if (path.endsWith('.css')) return 'text/css';
  if (path.endsWith('.svg')) return 'image/svg+xml';
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.webmanifest')) return 'application/manifest+json';
  return 'application/octet-stream';
}

async function install(handlers) {
  let work;
  handlers.install({ waitUntil: promise => { work = promise; } });
  await work;
}

async function activate(handlers) {
  let work;
  handlers.activate({ waitUntil: promise => { work = promise; } });
  await work;
}

async function cacheName(rev) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(manifest(rev))));
  return prefix + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

const stored = new Map([['other-app', new Map([['foreign', new Response('foreign')]])]]);
const privateInstall = worker([...manifest('private-test'), { url: 'assets/private.js', revision: 'private' }], stored,
  url => response(url, { cacheControl: String(url).includes('private') ? 'private, no-store' : 'public' }));
await assert.rejects(install(privateInstall), /uncacheable/);
assert.ok(![...stored.values()].some(cache => [...cache.keys()].some(url => String(url).includes('private'))));

const v1 = worker(manifest('v1'), stored);
await install(v1);
const v1Name = await cacheName('v1');
const v1Cache = stored.get(v1Name);
assert.ok(v1Cache, 'healthy v1 should install');
const v1Snapshot = new Map(v1Cache);

const failures = [
  ['SPA html fallback for a JavaScript asset', url => url.endsWith('.js')
    ? response(url, { type: 'text/html' }) : response(url)],
  ['wrong type for a stylesheet', url => url.endsWith('.css')
    ? response(url, { type: 'text/html; charset=utf-8' }) : response(url)],
  ['interrupted network', url => {
    if (url.endsWith('.js')) throw new Error('network interrupted');
    return response(url);
  }],
  ['HTTP error', url => response(url, { status: url.endsWith('.css') ? 503 : 200 })],
  ['no-store asset', url => response(url, { cacheControl: url.endsWith('.svg') ? 'no-store' : 'public' })],
  ['network/put interruption', Object.assign(async url => response(url), {
    failPut: url => String(url).endsWith('/assets/app.css'),
  })],
];

for (const [label, plan] of failures) {
  const v2 = worker(manifest('v2-' + label), stored, plan);
  await assert.rejects(install(v2), undefined, label + ' should reject the update install');
  assert.deepEqual([...stored.get(v1Name).keys()], [...v1Snapshot.keys()], label + ' must preserve v1');
  assert.deepEqual([...stored.get(v1Name).entries()], [...v1Snapshot.entries()], label + ' must preserve v1 responses');
  assert.equal([...stored.keys()].filter(name => name.startsWith(prefix)).length, 1,
    label + ' must not leave a partial shell cache');
}

const duplicate = worker(manifest('v1'), stored, () => { throw new Error('offline'); });
await install(duplicate);
assert.deepEqual([...stored.get(v1Name).entries()], [...v1Snapshot.entries()]);

const healthyV2 = worker(manifest('v2-good'), stored);
await install(healthyV2);
const v2Name = await cacheName('v2-good');
assert.ok(stored.has(v1Name), 'v1 remains until v2 activation');
await activate(healthyV2);
assert.equal(stored.has(v1Name), false, 'activation removes the prior shell');
assert.ok(stored.has(v2Name), 'activation keeps the new shell');
assert.ok(stored.has('other-app'), 'activation preserves foreign caches');

for (const path of ['rest/v1/notes', 'app-public-config.json', 'assets/app.js?token=test', 'auth/v1/user']) {
  let handled = false;
  healthyV2.fetch({ request: new Request(new URL(path, scope)), respondWith: () => { handled = true; } });
  assert.equal(handled, false, path + ' must not be served by the worker');
}

for (const request of [
  new Request(scope + 'assets/app.js', { headers: { authorization: 'synthetic' } }),
  new Request(scope + 'index.html', { cache: 'no-store' }),
  new Request(scope + 'assets/app.js', { method: 'POST' }),
  new Request('https://other.invalid/assets/app.js'),
]) {
  let handled = false;
  healthyV2.fetch({ request, respondWith: () => { handled = true; } });
  assert.equal(handled, false, 'private or external request must bypass the cache');
}
console.log('Worker update rollback, retry, activation cleanup, and private request checks completed.');
