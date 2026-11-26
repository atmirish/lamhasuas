import { cookie, parseToken, checkToken, countDevices, json } from '../_auth.js';

// Lock this device: gives its place on the code back. The ls_dev cookie stays, so unlocking again
// on the same computer is still counted as one device.
export async function onRequestPost({ request, env }) {
  const tok = cookie(request, 'ls_access');
  const t = parseToken(tok);
  if (t && env.LS_KV && (await checkToken(env, tok))) {
    await env.LS_KV.delete(`dev:${t.code}:${t.dev}`);
    const rec = await env.LS_KV.get('code:' + t.code, 'json');
    if (rec) { rec.devices = await countDevices(env, t.code); await env.LS_KV.put('code:' + t.code, JSON.stringify(rec)); }
  }
  return json({ ok: true }, 200, { 'set-cookie': 'ls_access=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' });
}
