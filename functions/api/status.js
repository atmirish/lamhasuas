import { checkToken, cookie, json } from '../_auth.js';
import { getFree } from '../_free.js';
export async function onRequestGet({ request, env }) {
  const rec = await checkToken(env, cookie(request, 'ls_access'));
  return json({ unlocked: !!rec, school: rec ? (rec.school || '') : '', lang: rec && rec.lang === 'ga' ? 'ga' : 'en', free: await getFree(env) });
}
