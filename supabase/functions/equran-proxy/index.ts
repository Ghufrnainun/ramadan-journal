// The active time adapters use validated GET requests. The unrestricted legacy relay is retired.
export function handle(_req: Request) {
  return Response.json({ success: false, error: 'Legacy relay retired' }, {
    status: 410,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

if (import.meta.main) Deno.serve(handle);
