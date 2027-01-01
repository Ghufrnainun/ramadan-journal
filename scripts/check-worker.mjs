import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const handlers = {};
const stored = new Map();
const keys = ['other-app', 'myramadhanku-static-legacy'];
const self = {
  skipWaiting: async () => {},
  __WB_MANIFEST: ['index.html', 'assets/app.js', 'assets/private.js'].map(url => ({ url, revision: 'v2' })),
  location: new URL('https://test.invalid/sw.js'),
  registration: { scope: 'https://test.invalid/' },
  addEventListener: (event, handler) => { handlers[event] = handler; },
  clients: { claim: async () => {} },
};
const cache = {
  addAll: async urls => { for (const url of urls) stored.set(url, await fetch(url)); },
  put: async (url, response) => stored.set(url, response),
  match: async url => stored.get(url),
};
const caches = {
  open: async () => cache, keys: async () => [...keys],
  delete: async key => keys.splice(keys.indexOf(key), 1),
};
const fetch = async url => new Response('synthetic', {
  headers: { 'cache-control': String(url).includes('private') ? 'private, no-store' : 'public' },
});
vm.runInNewContext(source, { self, URL, crypto, clients: self.clients, caches, fetch, TextEncoder, location: self.location });
let done;
await assert.rejects(async () => {
  handlers.install({ waitUntil: work => { done = work; } });
  await done;
}, /uncacheable/);
assert.ok(![...stored.keys()].some(key => String(key).includes('private')));
for (const path of ['rest/v1/notes', 'app-public-config.json', 'assets/app.js?token=test', 'auth/v1/user']) {
  let handled = false;
  handlers.fetch({ request: new Request(new URL(path, self.location)), respondWith: () => { handled = true; } });
  assert.equal(handled, false);
}
handlers.activate({ waitUntil: work => { done = work; } });
await done;
assert.ok(keys.includes('other-app'));
console.log('Worker refused private assets, ignored personal endpoints and preserved unrelated caches.');
