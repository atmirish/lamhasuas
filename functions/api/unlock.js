import { codes, norm, makeToken } from '../_auth.js';
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });

export async function onRequestPost({ request, env }) {
  let code = '';
  try { code = norm((await request.json()).code); } catch (e) {}
  const id = codes(env)[code];
  if (!id) { await new Promise(r => setTimeout(r, 800)); return json({ ok: false }, 401); }   // slow down guessing
  const tok = await makeToken(env, id);
  return json({ ok: true }, 200, { 'set-cookie': `ls_access=${tok}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax` });
}
