import { norm, findCode, usable, makeToken, json, cookie, countDevices, today } from '../_auth.js';

// The device number lives in its own long-lived cookie (ls_dev), so the same computer is counted once
// even if it is locked and unlocked again.
export async function onRequestPost({ request, env }) {
  let code = '';
  try { code = norm((await request.json()).code); } catch (e) {}
  const rec = await findCode(env, code);
  const u = usable(rec);
  if (u !== 'ok') { await new Promise(r => setTimeout(r, 800)); return json({ ok: false, reason: u }, u === 'none' ? 401 : 403); }   // slow down guessing
  let dev = cookie(request, 'ls_dev');
  if (!/^[a-f0-9]{12}$/.test(dev || '')) dev = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  if (env.LS_KV && !rec.env) {
    const key = `dev:${code}:${dev}`;
    if (!(await env.LS_KV.get(key))) {
      const n = await countDevices(env, code);
      if (rec.limit && n >= rec.limit) { return json({ ok: false, reason: 'full' }, 403); }
      await env.LS_KV.put(key, today());
      rec.devices = n + 1;
    }
    rec.lastUsed = today();
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
  }
  const tok = await makeToken(env, code, dev, rec.expires);
  const h = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
  h.append('set-cookie', `ls_access=${tok}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax`);
  h.append('set-cookie', `ls_dev=${dev}; Path=/; Max-Age=157680000; Secure; HttpOnly; SameSite=Lax`);
  return new Response(JSON.stringify({ ok: true, school: rec.school || '' }), { headers: h });
}
