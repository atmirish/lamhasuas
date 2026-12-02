import { isAdmin, json } from '../../_auth.js';

// Admin: the confirmed news list (teachers who ticked the box and confirmed by email), newest first.
export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false, reason: 'signin' }, 401);
  if (!env.LS_KV) return json({ ok: false }, 503);
  const out = []; let pending = 0, cursor;
  do {
    const r = await env.LS_KV.list({ prefix: 'news', cursor, limit: 1000 });
    for (const k of r.keys) {
      if (k.name.startsWith('newsp:')) { pending++; continue; }
      if (!k.name.startsWith('news:')) continue;
      const v = await env.LS_KV.get(k.name, 'json'); if (v) out.push(v);
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  out.sort((a, b) => (b.confirmed || '').localeCompare(a.confirmed || ''));
  return json({ ok: true, list: out, pending });
}
