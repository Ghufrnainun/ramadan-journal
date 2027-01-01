export function handle(req: Request, read = (name: string) => Deno.env.get(name)) {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return new Response(null, { status: 403, headers });
  if (req.method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET' } });
  const supabaseUrl = read('SUPABASE_URL');
  const supabaseAnonKey = read('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) return new Response(null, { status: 503, headers });
  return Response.json({ supabaseUrl, supabaseAnonKey }, { headers });
}

if (import.meta.main) Deno.serve(req => handle(req));
