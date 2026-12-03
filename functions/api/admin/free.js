import { isAdmin, json } from '../../_auth.js';
import { FREECAT } from '../../_freecat.js';
import { getFree, cleanFree } from '../../_free.js';

// Admin: GET the free games for each app (and every game to choose from). POST {free:{path:[keys]}} to change them, or {reset:true}.
export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false, reason: 'signin' }, 401);
  return json({ ok: true, free: await getFree(env), apps: FREECAT.apps, def: FREECAT.default });
}
export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false, reason: 'signin' }, 401);
  if (!env.LS_KV) return json({ ok: false, reason: 'unavailable' }, 503);
  let b = {}; try { b = await request.json(); } catch (e) {}
  if (b.reset) { await env.LS_KV.delete('config:free'); return json({ ok: true, free: cleanFree(FREECAT.default) }); }
  const free = cleanFree(b.free);
  await env.LS_KV.put('config:free', JSON.stringify(free));
  return json({ ok: true, free });
}
