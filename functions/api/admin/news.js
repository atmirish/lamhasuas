import { isAdmin, json } from '../../_auth.js';

// Admin: the news list, newest first. Confirmed teachers, plus those who ticked the box but haven't opened the confirm link yet (pending: never emailed news).
export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false, reason: 'signin' }, 401);
  if (!env.LS_KV) return json({ ok: false }, 503);
  const out = []; let pending = 0, cursor;
  do {
    const r = await env.LS_KV.list({ prefix: 'news', cursor, limit: 1000 });
    for (const k of r.keys) {
      const isP = k.name.startsWith('newsp:');
      if (!isP && !k.name.startsWith('news:')) continue;
      const v = await env.LS_KV.get(k.name, 'json'); if (!v) continue;
      if (isP) { pending++; v.pending = true; }
      out.push(v);
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  out.sort((a, b) => (b.confirmed || b.asked || '').localeCompare(a.confirmed || a.asked || ''));
  return json({ ok: true, list: out, pending });
}

// TEST SITE ONLY: clear the whole news list (confirmed and waiting). Refused on the live site, where it holds real consent.
export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false, reason: 'signin' }, 401);
  if (!env.LS_KV) return json({ ok: false }, 503);
  if (!new URL(request.url).hostname.endsWith('.lamhasuas.pages.dev')) return json({ ok: false, reason: 'Only on the test site' }, 403);
  let b = {}; try { b = await request.json(); } catch (e) {}
  if (b.action !== 'clear') return json({ ok: false }, 400);
  let n = 0, cursor;
  do {
    const r = await env.LS_KV.list({ prefix: 'news', cursor, limit: 1000 });
    for (const k of r.keys) if (k.name.startsWith('news:') || k.name.startsWith('newsp:')) { await env.LS_KV.delete(k.name); n++; }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return json({ ok: true, removed: n });
}
