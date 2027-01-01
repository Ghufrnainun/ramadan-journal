import { handle as config } from './public-config/index.ts';
import { handle as proxy } from './equran-proxy/index.ts';

function check(ok: boolean) {
  if (!ok) throw new Error('Unexpected response');
}

Deno.test('legacy relay never fetches unapproved material', async () => {
  for (const method of ['GET', 'POST', 'OPTIONS']) {
    const response = await proxy(new Request('http://localhost/?endpoint=doa', { method }));
    check(response.status === 410 && response.headers.get('cache-control') === 'no-store');
    check(!response.headers.has('access-control-allow-origin'));
  }
});

Deno.test('config exposes only public client fields to same-origin reads', async () => {
  const url = 'http://localhost/';
  const read = (name: string) => ({ SUPABASE_URL: url, SUPABASE_ANON_KEY: 'synthetic' })[name];
  const ok = await config(new Request(url), read);
  check(ok.status === 200 && ok.headers.get('cache-control') === 'no-store');
  check(JSON.stringify(await ok.json()) === JSON.stringify({ supabaseUrl: url, supabaseAnonKey: 'synthetic' }));
  check(config(new Request(url, { method: 'POST' }), read).status === 405);
  check(config(new Request(url, { headers: { Origin: 'https://other.example' } }), read).status === 403);
  check(config(new Request(url), () => undefined).status === 503);
});
