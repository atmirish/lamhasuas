import { norm, findCode, usable, makeToken, json } from '../_auth.js';

export async function onRequestPost({ request, env }) {
  let code = '';
  try { code = norm((await request.json()).code); } catch (e) {}
  const rec = await findCode(env, code);
  const u = usable(rec);
  if (u !== 'ok') { await new Promise(r => setTimeout(r, 800)); return json({ ok: false, reason: u }, u === 'none' ? 401 : 403); }   // slow down guessing
  const dev = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  if (env.LS_KV && !rec.env) {
    rec.devices = (rec.devices || 0) + 1;
    rec.lastUsed = new Date().toISOString().slice(0, 10);
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    await env.LS_KV.put(`dev:${code}:${dev}`, rec.lastUsed);
  }
  const tok = await makeToken(env, code, dev, rec.expires);
  return json({ ok: true, school: rec.school || '' }, 200, { 'set-cookie': `ls_access=${tok}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax` });
}
