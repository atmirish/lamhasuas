import { normTeacher, findCode, usable, makeTeacherToken, checkTeacher, cookie, json, same } from '../_auth.js';

// Teacher code: opens teacher-only things (the classroom tools) on this computer.
// GET → {ok, school}.  POST {key} → sets the ls_teacher cookie.  POST {action:'signout'} → clears it.
export async function onRequestGet({ request, env }) {
  const rec = await checkTeacher(env, cookie(request, 'ls_teacher'));
  return json({ ok: !!rec, school: rec ? (rec.school || '') : '' });
}
export async function onRequestPost({ request, env }) {
  let b = {};
  try { b = await request.json(); } catch (e) {}
  if (b.action === 'signout')
    return json({ ok: true }, 200, { 'set-cookie': 'ls_teacher=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' });
  const key = normTeacher(b.key);
  const code = env.LS_KV && key ? await env.LS_KV.get('tch:' + key) : null;
  const rec = code ? await findCode(env, code) : null;
  if (!rec || !rec.tchKey || !same(rec.tchKey, key)) { await new Promise(r => setTimeout(r, 900)); return json({ ok: false, reason: 'wrong' }, 401); }   // slow down guessing
  const u = usable(rec);
  if (u !== 'ok') return json({ ok: false, reason: u }, 403);
  const tok = await makeTeacherToken(env, rec.code, key, rec.expires);
  return json({ ok: true, school: rec.school || '' }, 200, { 'set-cookie': `ls_teacher=${tok}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax` });
}
