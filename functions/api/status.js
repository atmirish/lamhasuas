import { checkToken, cookie, json } from '../_auth.js';
export async function onRequestGet({ request, env }) {
  const rec = await checkToken(env, cookie(request, 'ls_access'));
  return json({ unlocked: !!rec, school: rec ? (rec.school || '') : '', lang: rec && rec.lang === 'ga' ? 'ga' : 'en' });
}
