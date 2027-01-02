import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import { chromium, webkit } from 'playwright-core';
import { PGlite } from '@electric-sql/pglite';
import { asUser, bootstrap, migrate, ownerA, ownerB, sessionA, sessionB } from './private/fixture.mjs';

const headers = await readFile(new URL('../dist/_headers', import.meta.url), 'utf8');
const csp = headers.match(/Content-Security-Policy: (.+)/)?.[1];
assert.ok(csp?.includes("script-src 'self'") && csp.includes("object-src 'none'"));
const db = await PGlite.create();
const identities = [ownerA, ownerB].map((id, i) => ({
  id, session: i ? sessionB : sessionA, token: randomUUID(), refresh: randomUUID(),
}));
const anon = randomUUID();
let upgraded = false;
let corruptUpdate = false;
let brokenAssets = 0;
let interrupt = false;
let rejectLogout = false;
let expired = false;
const replay = [];
const errors = [];
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png',
  webmanifest: 'application/manifest+json', svg: 'image/svg+xml', ico: 'image/x-icon' };
const routes = new Set(['/', '/auth', '/dashboard', '/quran', '/bookmarks', '/tracker', '/reflection',
  '/calendar', '/stats', '/goals', '/settings']);
let origin;
const server = createServer(async (req, res) => {
  const path = new URL(req.url, origin).pathname;
  function json(data, status = 200) {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'private, no-store' });
    res.end(JSON.stringify(data));
  }
  try {
    if (path === '/app-public-config.json') return json({ supabaseUrl: origin, supabaseAnonKey: anon });
    if (path.startsWith('/auth/') || path.startsWith('/rest/')) {
      const identity = identities.find(user => 'Bearer ' + user.token === req.headers.authorization);
      if (!identity || req.headers.apikey !== anon) return json({ message: 'unauthorized' }, 401);
      if (path === '/auth/v1/user' && expired) return json({ message: 'expired' }, 401);
      if (path === '/auth/v1/user') return json({ id: identity.id, aud: 'authenticated',
        role: 'authenticated', app_metadata: { provider: 'google' }, user_metadata: {} });
      if (path === '/auth/v1/logout') return rejectLogout ? json({ message: 'unavailable' }, 503) : json({});
      if (req.method !== 'POST') return json({}, 405);
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const args = JSON.parse(raw);
      const rpc = path.slice('/rest/v1/rpc/'.length);
      const queries = {
        private_apply: ['select public.private_apply($1::uuid, $2::jsonb) as result', [args.p_owner, JSON.stringify(args.p_operations)]],
        private_changes: ['select public.private_changes($1::uuid, $2::text, $3::integer) as result', [args.p_owner, args.p_after, args.p_limit]],
        private_legacy: ['select public.private_legacy($1::uuid) as result', [args.p_owner]],
        private_delete_account: ['select public.private_delete_account($1::uuid, $2::boolean) as result', [args.p_owner, args.p_confirmed]],
      };
      if (!Object.hasOwn(queries, rpc)) return json({}, 404);
      const result = await asUser(db, identity.id, identity.session, tx => tx.query(...queries[rpc]));
      if (rpc === 'private_apply') {
        replay.push(...args.p_operations.map(operation => operation.id));
        if (interrupt) { interrupt = false; res.destroy(); return; }
      }
      return json(result.rows[0].result);
    }

    const file = routes.has(path) ? '/index.html' : path;
    if (!/^\/(assets\/)?[\w.-]+\.(html|webmanifest|js|css|svg|png|ico)$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    if (corruptUpdate && file.startsWith('/assets/') && file.endsWith('.js')) {
      brokenAssets++;
      res.writeHead(200, { 'content-type': 'text/html' }).end('<html></html>');
      return;
    }
    let content = await readFile(new URL('../dist' + file, import.meta.url));
    if (file === '/sw.js' && (upgraded || corruptUpdate)) {
      const source = content.toString();
      content = source.replace(/("revision":")([^"]+)/, corruptUpdate ? '$1broken-$2' : '$1update-$2');
      assert.notEqual(content, source);
    }
    res.setHeader('Content-Security-Policy', csp);
    res.writeHead(200, { 'content-type': mime[file.split('.').pop()], 'cache-control': 'no-cache' });
    res.end(content);
  } catch (error) {
    if (error.code === '23503') return json({ code: error.code, message: 'legacy reference' }, 409);
    errors.push(error.code || error.name);
    json({ code: error.code }, 500);
  }
});

function openPage(context) {
  return context.newPage().then(page => {
    page.setDefaultTimeout(8500);
    page.on('pageerror', error => errors.push(error.name));
    return page;
  });
}
const by = (page, role, name) => page.getByRole(role, { name, exact: true });
const press = (page, name) => by(page, 'button', name).click();
const follow = (page, name) => by(page, 'link', name).click();
const see = (page, text) => page.getByText(text, { exact: false }).first().waitFor();
async function exportData(page, label) {
  await page.locator('main[aria-busy=false]').waitFor();
  const download = page.waitForEvent('download');
  await press(page, label);
  const file = await download;
  return JSON.parse(await readFile(await file.path(), 'utf8'));
}
async function signIn(page, who) {
  const user = identities[who];
  const fragment = new URLSearchParams({ access_token: user.token, refresh_token: user.refresh,
    expires_in: '3600', token_type: 'bearer', type: 'signup' });
  await page.goto(origin + '/auth#' + fragment);
  await see(page, 'Akun · Tersinkron');
}

async function measureStartup() {
  const browser = await chromium.launch();
  const elapsed = [];
  const counts = [];
  try {
    for (let i = 0; i < 5; i++) {
      const context = await browser.newContext({ serviceWorkers: 'block' });
      let count = 0;
      await context.route('**/*', route => {
        if (!route.request().url().startsWith(origin + '/')) return route.abort();
        count++;
        return route.continue();
      });
      const page = await openPage(context);
      const start = performance.now();
      await page.goto(origin + '/dashboard');
      await page.locator('button').first().waitFor();
      elapsed.push(Math.round(performance.now() - start));
      counts.push(count);
      assert.equal(page.url(), origin + '/dashboard');
      await context.close();
    }
    console.log('Chromium fresh contexts, first button ms / local requests', elapsed, counts);
  } finally {
    await browser.close();
  }
}

async function crossMidnight(browser) {
  const context = await browser.newContext({ timezoneId: 'America/Los_Angeles', permissions: [] });
  await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
  try {
    const page = await openPage(context);
    await page.clock.setFixedTime(new Date('2026-02-19T14:59:00Z'));
    await page.goto(origin + '/dashboard');
    await page.getByLabel('Cari kota').fill('Jayapura');
    await page.getByRole('button', { name: /Jayapura/ }).first().click();
    await see(page, 'Asia/Jayapura');
    await follow(page, 'Jurnal');
    const date = page.getByLabel('Tanggal catatan');
    const journal = page.getByLabel('Jurnal pribadi');
    await journal.fill('Synthetic before midnight');
    await page.getByLabel('Suasana hati (opsional)').fill('Synthetic mood');
    assert.equal(await date.inputValue(), '2026-02-19');
    await page.clock.setFixedTime(new Date('2026-02-19T15:01:00Z'));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('input[type=date]')?.value === '2026-02-20' ||
      new URL(location.href).searchParams.get('date') === '2026-02-19');
    assert.equal(await date.inputValue(), '2026-02-19');
    assert.equal(await journal.inputValue(), 'Synthetic before midnight');
    await press(page, 'Simpan jurnal');
    await page.locator('main[aria-busy=false]').waitFor();
    await follow(page, 'Hari ini');
    await follow(page, 'Jurnal');
    assert.equal(await date.inputValue(), '2026-02-20');
    assert.equal(await journal.inputValue(), '');
    await follow(page, 'Data dan akun');
    const saved = (await exportData(page, 'Ekspor data pribadi')).records.filter(row => row.key.endsWith(':journal'));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].key, 'day:2026-02-19:journal');
    assert.equal(saved[0].value.zone, 'Asia/Jayapura');
    assert.deepEqual(saved[0].value.data, { text: 'Synthetic before midnight', mood: 'Synthetic mood' });
    console.log('City midnight preserved unsaved text and its original day');

    await page.goto(origin + '/reflection?date=2026-02-19');
    await journal.fill('Synthetic shared draft');
    await press(page, 'Simpan draf');
    await see(page, 'Draf tersimpan');
    const other = await openPage(context);
    await other.goto(origin + '/reflection?date=2026-02-19');
    const otherJournal = other.getByLabel('Jurnal pribadi');
    assert.equal(await otherJournal.inputValue(), 'Synthetic shared draft');
    await otherJournal.fill('Synthetic local edit');
    await journal.fill('Synthetic newer draft');
    await press(page, 'Simpan draf');
    await page.locator('main[aria-busy=false]').waitFor();
    await press(other, 'Simpan jurnal');
    await see(other, 'Catatan berubah.');
    assert.equal(await otherJournal.inputValue(), 'Synthetic local edit');
    await other.close();
    await follow(page, 'Data dan akun');
    const rows = (await exportData(page, 'Ekspor data pribadi')).records;
    assert.equal(rows.find(row => row.key.endsWith(':draft')).value.data.text, 'Synthetic newer draft');
    assert.equal(rows.find(row => row.key.endsWith(':journal')).value.data.text, 'Synthetic before midnight');
    console.log('Two real tabs preserved the draft and saved journal on a stale publication');

    const tracker = origin + '/tracker?date=2026-02-19';
    await page.goto(tracker);
    await page.getByLabel('Tidak berpuasa').click();
    const reason = page.getByLabel('Alasan (opsional)');
    const saveReason = async text => {
      await reason.fill(text);
      await press(page, 'Simpan alasan');
      await page.locator('main[aria-busy=false]').waitFor();
    };
    await saveReason('Synthetic original');
    await saveReason('Synthetic change');
    await press(page, 'Urungkan');
    await page.locator('main[aria-busy=false]').waitFor();
    assert.equal(await reason.inputValue(), 'Synthetic original');
    const peer = await openPage(context);
    await peer.goto(tracker);
    const pending = peer.getByLabel('Alasan (opsional)');
    await pending.fill('Synthetic unsaved');
    await saveReason('Synthetic newer');
    await press(peer, 'Simpan alasan');
    await see(peer, 'Catatan berubah.');
    assert.equal(await pending.inputValue(), 'Synthetic unsaved');
    await peer.close();
    await page.reload();
    assert.equal(await reason.inputValue(), 'Synthetic newer');
    await page.getByLabel('Belum dicatat').click();
    await reason.waitFor({ state: 'hidden' });
    await page.getByLabel('Tidak berpuasa').click();
    assert.equal(await reason.inputValue(), '');
    console.log('Fasting reason follows undo and reset, with stale edits kept for copying');

    const goals = origin + '/goals?date=2026-02-19';
    await page.goto(goals);
    await page.getByLabel('Nama target').fill('Synthetic goal');
    await press(page, 'Tambah target');
    await by(page, 'button', 'Jeda').waitFor();
    const editor = await openPage(context);
    await editor.goto(goals);
    await by(editor, 'button', 'Jeda').waitFor();
    const title = editor.getByLabel('Nama target').first();
    await title.fill('Synthetic local edit');
    await press(page, 'Jeda');
    await by(editor, 'button', 'Lanjutkan').waitFor();
    assert.equal(await title.inputValue(), 'Synthetic local edit');
    await press(editor, 'Ubah');
    await see(editor, 'Catatan berubah.');
    assert.equal(await title.inputValue(), 'Synthetic local edit');
    await editor.close();
    await page.reload();
    await by(page, 'button', 'Lanjutkan').waitFor();
    assert.equal(await page.getByLabel('Nama target').first().inputValue(), 'Synthetic goal');
    console.log('Concurrent goal pause kept the saved version and the unsaved edit separate');
    const sameTabTitle = page.getByLabel('Nama target').first();
    await sameTabTitle.fill('Synthetic revised title');
    await press(page, 'Lanjutkan');
    await by(page, 'button', 'Jeda').waitFor();
    assert.equal(await sameTabTitle.inputValue(), 'Synthetic revised title');
    await press(page, 'Ubah');
    await page.locator('main[aria-busy=false]').waitFor();
    await page.reload();
    await by(page, 'button', 'Jeda').waitFor();
    assert.equal(await sameTabTitle.inputValue(), 'Synthetic revised title');
    console.log('Same-tab resume preserves a pending goal title through update and reload');
  } finally {
    await context.close();
  }
}

async function restartOffline() {
  const prefix = join(await realpath(tmpdir()), 'ramadan-guest-');
  const profile = await mkdtemp(prefix);
  try {
    for (const restart of [false, true]) {
      const context = await chromium.launchPersistentContext(profile, {
        offline: restart, permissions: [], acceptDownloads: true,
      });
      try {
        await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
        const page = await openPage(context);
        const navigation = await page.goto(origin + '/reflection?date=2026-02-19');
        const journal = page.getByLabel('Jurnal pribadi');
        if (!restart) {
          await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
          await context.setOffline(true);
          await journal.fill('Synthetic cold start');
          await press(page, 'Simpan draf');
          await see(page, 'Draf tersimpan');
        } else {
          assert.ok(navigation.fromServiceWorker());
          assert.equal(await page.evaluate(() => navigator.onLine), false);
          assert.equal(await journal.inputValue(), 'Synthetic cold start');
          await follow(page, 'Data dan akun');
          const data = await exportData(page, 'Ekspor data pribadi');
          assert.equal(data.records.length, 1);
          assert.equal(data.records[0].key, 'day:2026-02-19:draft');
          assert.equal(data.records[0].value.data.text, 'Synthetic cold start');
          console.log('Chromium process restarted offline with the saved draft and matching export');
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    if (await realpath(profile) !== profile || !profile.startsWith(prefix)) throw new Error('Unexpected temporary profile path');
    await rm(profile, { recursive: true, maxRetries: 3 });
  }
}

async function checkFailedUpdate(page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    assert.deepEqual(installabilityErrors, []);
  } finally {
    await cdp.detach();
  }

  corruptUpdate = true;
  try {
    const result = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const previous = reg.active;
      const before = await caches.keys();
      const state = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Update did not settle')), 10000);
        reg.addEventListener('updatefound', () => {
          const candidate = reg.installing;
          const observe = () => {
            if (['redundant', 'installed', 'activated'].includes(candidate.state)) {
              clearTimeout(timeout);
              resolve(candidate.state);
            }
          };
          candidate.addEventListener('statechange', observe);
          observe();
        }, { once: true });
      });
      await reg.update();
      return { state: await state, before, after: await caches.keys(),
        preserved: reg.active === previous && previous.state === 'activated' && !reg.waiting };
    });
    assert.ok(brokenAssets > 0);
    assert.equal(result.state, 'redundant');
    assert.ok(result.preserved && result.before.length > 0);
    assert.deepEqual(result.after, result.before);
    console.log('Chromium installability checks passed and broken update kept the active shell');
  } finally {
    corruptUpdate = false;
  }
}

async function exercise(engine) {
  const browser = await engine.launch();
  const context = await browser.newContext({
    viewport: { width: engine === chromium ? 360 : 820, height: 800 },
    timezoneId: 'America/Los_Angeles', reducedMotion: 'reduce', permissions: [], acceptDownloads: true,
  });
  await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
  let page = await openPage(context);
  try {
    if (engine === chromium) await crossMidnight(browser);
    const start = performance.now();
    await page.goto(origin + '/dashboard');
    await see(page, 'Tamu · Di perangkat ini');
    console.log(engine.name(), browser.version(), 'first guest ready ms', Math.round(performance.now() - start));
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => document.activeElement?.tagName);
    console.log('Keyboard entry', focus);
    assert.ok(['A', 'INPUT', 'BUTTON'].includes(focus));
    await by(page, 'link', 'Catat').focus();
    await page.keyboard.press('Enter');
    await page.getByLabel('Tanggal catatan').waitFor();
    await follow(page, 'Hari ini');
    await page.getByLabel('Cari kota').fill('Jayapura');
    await page.getByRole('button', { name: /Jayapura/ }).first().click();
    await see(page, 'menunggu verifikasi');
    assert.equal(await page.getByText('Berikutnya').count(), 0);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    if (process.env.PROOF_DIR) await page.screenshot({ path: process.env.PROOF_DIR + '/' + engine.name() + '-held.png', fullPage: true });
    console.log(engine.name(), 'service worker support', await page.evaluate(() => 'serviceWorker' in navigator));
    await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
    if (engine === chromium) await checkFailedUpdate(page);
    await context.setOffline(true);
    await page.getByLabel('Sedang berpuasa').click();
    await page.waitForFunction(() => document.querySelectorAll('input[type=radio]')[1]?.checked);
    await page.locator('[aria-busy=false]').waitFor();
    await follow(page, 'Quran');
    await page.getByLabel('Cari surah, juz, atau ayat').fill('juz 2');
    await see(page, 'Edisi ini masih ditahan');
    await page.getByRole('button', { name: /142/ }).first().waitFor();
    await page.locator('[name=surah]').fill('2');
    await page.locator('[name=ayah]').fill('142');
    await press(page, 'Buka');
    await see(page, 'Surah 2 · Ayat 142');
    await press(page, 'Tandai ayat');
    await see(page, 'Hapus penanda');
    await follow(page, 'Jurnal');
    await page.getByLabel('Jurnal pribadi').fill('Synthetic guest note');
    await page.evaluate(() => {
      const original = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name !== 'owners') return original.apply(this, args);
        IDBObjectStore.prototype.put = original;
        throw new DOMException('Synthetic quota limit', 'QuotaExceededError');
      };
    });
    await press(page, 'Simpan draf');
    await see(page, 'Penyimpanan tidak tersedia');
    assert.equal(await page.getByLabel('Jurnal pribadi').inputValue(), 'Synthetic guest note');
    assert.equal(await page.getByText('Draf tersimpan').count(), 0);
    await press(page, 'Simpan draf');
    await see(page, 'Draf tersimpan');
    await press(page, 'Simpan jurnal');
    await page.getByText('Draf tersimpan').waitFor({ state: 'hidden' });
    await page.locator('[aria-busy=false]').waitFor();
    await press(page, 'English');
    await see(page, 'Private journal');
    await page.close();
    page = await openPage(context);
    await page.goto(origin + '/reflection');
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    console.log(engine.name(), 'offline tab reopened');
    const journal = page.getByLabel('Private journal');
    await journal.waitFor();
    assert.equal(await journal.inputValue(), 'Synthetic guest note');
    await follow(page, 'Quran');
    await see(page, 'Surah 2 · Verse 142');
    await see(page, 'Remove bookmark');
    await follow(page, 'Today');
    await see(page, 'Jayapura');
    assert.equal(await page.getByLabel('Fasting in progress').isChecked(), true);
    assert.equal(await page.getByLabel('Quran reading').isChecked(), false);
    await follow(page, 'Goals');
    await page.getByLabel('Goal name').fill('Synthetic daily target');
    await press(page, 'Add goal');
    await press(page, 'Pause');
    await press(page, 'Resume');
    await by(page, 'button', 'Pause').waitFor();
    await press(page, 'Delete');
    await by(page, 'button', 'Pause').waitFor({ state: 'hidden' });
    await follow(page, 'Data and account');
    const exported = await exportData(page, 'Export private data');
    assert.equal(exported.records.filter(row => row.key.endsWith(':journal')).length, 1);
    assert.equal(exported.records.find(row => row.key === 'position').value.ayah, 142);
    assert.equal(exported.records.some(row => row.key.endsWith(':draft')), false);
    assert.deepEqual(exported.pending, []);
    await context.setOffline(false);
    console.log(engine.name(), 'guest export verified', exported.records.length, 'records');
    if (engine !== chromium) {
      // Interrupt one domain record while keeping the owner envelope valid.
      await page.evaluate(async () => {
        const open = indexedDB.open('teman-ramadhan-private');
        await new Promise((resolve, reject) => {
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('owners', 'readwrite');
            const store = tx.objectStore('owners');
            const request = store.get('guest');
            request.onsuccess = () => {
              const data = request.result;
              data.records.find(row => row.key.endsWith(':journal')).value.kind = 'unknown';
              store.put(data, 'guest');
            };
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onabort = () => reject(tx.error);
          };
        });
      });
      await page.reload();
      await see(page, 'Data tidak valid');
      const recovery = await exportData(page, 'Ekspor data pribadi');
      assert.equal(recovery.records.length, exported.records.length);
      assert.equal(recovery.records.find(row => row.key.endsWith(':journal')).value.data.text, 'Synthetic guest note');
      console.log('Recovered owner export with a malformed journal');
      return;
    }
    const other = await openPage(context);
    await other.goto(origin + '/reflection');
    await other.getByLabel('Private journal').fill('Synthetic concurrent draft');
    await follow(page, 'Journal');
    await page.getByLabel('Private journal').fill('Synthetic first tab');
    await press(page, 'Save journal');
    await page.locator('main[aria-busy=false]').waitFor();
    await press(other, 'Save journal');
    await see(other, 'Record changed');
    assert.equal(await other.getByLabel('Private journal').inputValue(), 'Synthetic concurrent draft');
    await other.close();
    await press(page, 'Undo');
    await page.locator('main[aria-busy=false]').waitFor();
    assert.equal(await page.getByLabel('Private journal').inputValue(), 'Synthetic guest note');
    await signIn(page, 0);
    await follow(page, 'Data dan akun');
    await press(page, 'Jangan impor');
    await see(page, 'Data tetap terpisah.');
    assert.equal((await exportData(page, 'Ekspor data pribadi')).records.length, 0);
    await press(page, 'Impor catatan tamu');
    await see(page, 'Account · Synced');
    await press(page, 'Import guest records');
    await see(page, 'Imported 0');
    assert.equal((await exportData(page, 'Export private data')).records.length, exported.records.length);
    rejectLogout = true;
    await press(page, 'Sign out');
    await see(page, 'Sign-out failed. Your account is still active.');
    await see(page, 'Account ·');
    rejectLogout = false;
    await press(page, 'Sign out');
    await see(page, 'Guest · On this device');
    await signIn(page, 1);
    await follow(page, 'Data dan akun');
    assert.equal((await exportData(page, 'Ekspor data pribadi')).records.length, 0);
    expired = true;
    await press(page, 'Sinkronkan');
    await see(page, 'Guest · On this device');
    expired = false;
    await signIn(page, 1);
    await follow(page, 'Data dan akun');
    await press(page, 'Keluar');
    await see(page, 'Guest · On this device');
    const user = identities[0];
    await page.goto(origin + '/auth#' + new URLSearchParams({ access_token: user.token, refresh_token: user.refresh,
      expires_in: '3600', token_type: 'bearer', type: 'signup' }));
    await see(page, 'Account · Synced');
    await follow(page, 'Journal');
    assert.equal(await page.getByLabel('Private journal').inputValue(), 'Synthetic guest note');
    await context.setOffline(true);
    await page.getByLabel('Private journal').fill('Synthetic queued after update');
    await press(page, 'Save journal');
    await see(page, 'Sync pending');
    upgraded = true;
    interrupt = true;
    await context.setOffline(false);
    await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; await reg.update(); });
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).waiting));
    await page.close();
    page = await openPage(context);
    await page.goto(origin + '/settings');
    await see(page, 'Account ·');
    await page.locator('main[aria-busy=false]').waitFor();
    await press(page, 'Sync now');
    await page.locator('main[aria-busy=false]').waitFor();
    await see(page, 'Account · Synced');
    const after = await exportData(page, 'Export private data');
    assert.equal(after.pending.length, 0);
    assert.equal(after.records.filter(row => row.value?.data?.text === 'Synthetic queued after update').length, 1);
    assert.ok(replay.length > new Set(replay).size);
    const keys = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async key =>
      (await (await caches.open(key)).keys()).map(request => new URL(request.url).pathname)))).flat());
    console.log('Public assets in shell', keys.length);
    assert.ok(keys.length > 2 && keys.every(key =>
      /^\/(assets\/[\w.-]+\.(js|css|woff2)|index\.html|manifest\.webmanifest|icon-\d+\.svg|pwa-\d+x\d+\.png|favicon\.ico)$/.test(key)));
    // Reproduce a pre-upgrade cross-owner reference using only local fixture data.
    const item = randomUUID();
    await db.query("insert into public.checklist_items(id,user_id,label_id,label_en) values ($1,$2,'Test','Test')", [item, ownerA]);
    await db.query("insert into public.daily_checklist(user_id,item_id,note) values ($1,$2,'Synthetic legacy note')", [ownerB, item]);
    page.once('dialog', dialog => dialog.accept());
    await press(page, 'Delete account');
    await see(page, 'Account not deleted');
    await see(page, 'Account ·');
    assert.equal((await exportData(page, 'Export private data')).records.length, after.records.length);
    const replacement = randomUUID();
    await db.query("insert into public.checklist_items(id,user_id,label_id,label_en) values ($1,$2,'Test','Test')", [replacement, ownerB]);
    await asUser(db, ownerB, sessionB, tx => tx.query('update public.daily_checklist set item_id=$1 where item_id=$2', [replacement, item]));
    page.once('dialog', dialog => dialog.accept());
    await press(page, 'Delete account');
    await see(page, 'Guest · On this device');
    assert.equal((await db.query('select count(*)::int as n from auth.users where id=$1', [ownerA])).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int as n from auth.users where id=$1', [ownerB])).rows[0].n, 1);
    assert.equal((await db.query('select note from public.daily_checklist where item_id=$1', [replacement])).rows[0].note,
      'Synthetic legacy note');
    console.log('Blocked unsafe account deletion, then preserved the other owner after repair');
    console.log('J3/J7 SDK + synthetic Auth/PostgREST + PGlite verified, replay safe, shell assets', keys.length);
  } finally {
    await browser.close();
  }
}

try {
  await bootstrap(db, { legacyApiGrants: true });
  await migrate(db);
  for (const { id, session } of identities) {
    await db.query('insert into auth.users (id,email) values ($1,$2)', [id, id.slice(-1) + '@example.test']);
    await db.query('insert into auth.sessions (id,user_id) values ($1,$2)', [session, id]);
  }
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
  await measureStartup();
  await restartOffline();
  await exercise(chromium);
  await exercise(webkit);
  assert.deepEqual(errors, []);
} finally {
  server.close();
  await db.close();
}
