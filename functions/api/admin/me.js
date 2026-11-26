import { isAdmin, json } from '../../_auth.js';
export async function onRequestGet({ request, env }) {
  return json({ admin: await isAdmin(env, request), keySet: !!env.LS_ADMIN, kv: !!env.LS_KV });
}
