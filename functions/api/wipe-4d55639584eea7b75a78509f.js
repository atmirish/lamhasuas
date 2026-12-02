// TEMPORARY, test site only: clears the test codes database except TEST-8472. Removed straight after use.
import { live } from '../_pay.js';
export async function onRequestGet({ request, env }) {
  if (live(request) || !env.LS_KV) return new Response('no', { status: 404 });
  const keep = new Set(['code:TEST-8472']), gone = {};
  let cursor;
  do {
    const r = await env.LS_KV.list({ cursor, limit: 1000 });
    for (const k of r.keys) {
      if (keep.has(k.name)) continue;
      await env.LS_KV.delete(k.name);
      const p = k.name.split(':')[0]; gone[p] = (gone[p] || 0) + 1;
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return new Response(JSON.stringify({ ok: true, gone }), { headers: { 'content-type': 'application/json' } });
}
