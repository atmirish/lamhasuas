import { checkToken, cookie } from '../_auth.js';
export async function onRequestGet({ request, env }) {
  const ok = await checkToken(env, cookie(request, 'ls_access'));
  return new Response(JSON.stringify({ unlocked: ok }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
