import { sig, same, json } from '../../_auth.js';
// POST {key}: sets the admin cookie when the key matches LS_ADMIN. DELETE: signs out.
export async function onRequestPost({ request, env }) {
  if (!env.LS_ADMIN) return json({ ok: false, reason: 'not_set' }, 403);
  let k = '';
  try { k = String((await request.json()).key || ''); } catch (e) {}
  if (!same(k, env.LS_ADMIN)) { await new Promise(r => setTimeout(r, 1000)); return json({ ok: false }, 401); }
  const v = await sig(env, 'admin:' + env.LS_ADMIN);
  return json({ ok: true }, 200, { 'set-cookie': `ls_admin=${v}; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Strict` });
}
export async function onRequestDelete() {
  return json({ ok: true }, 200, { 'set-cookie': 'ls_admin=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict' });
}
