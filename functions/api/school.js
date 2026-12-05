import { queueReminder } from '../_remind.js';
import { send, newCodeMail } from '../_mail.js';
import { norm, findCode, usable, json, countDevices, managerHash, same, newCode, deleteDevices, today, setTeacherKey } from '../_auth.js';

// Manage my school: the principal sends the class code and the school manager key.
// POST {code, key, action: 'info' | 'lockall' | 'newcode' | 'newteacher' | 'lang', lang: 'en' | 'ga'}
export async function onRequestPost({ request, env }) {
  if (!env.LS_KV) return json({ ok: false, reason: 'unavailable' }, 503);
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const code = norm(b.code);
  const rec = code ? await env.LS_KV.get('code:' + code, 'json') : null;
  if (!rec || !rec.mgrHash || !same(rec.mgrHash, await managerHash(env, b.key))) {
    await new Promise(r => setTimeout(r, 1000));                 // slow down guessing
    return json({ ok: false, reason: 'wrong' }, 401);
  }
  const info = async (r, c) => ({ ok: true, code: c, school: r.school, devices: await countDevices(env, c), limit: r.limit || 0,
    expires: r.expires || '', lastUsed: r.lastUsed || '', status: usable(r), plan: r.plan || '', lang: r.lang === 'ga' ? 'ga' : 'en', teacherCode: r.tchKey || '' });
  if (!rec.tchKey) { await setTeacherKey(env, rec); await env.LS_KV.put('code:' + code, JSON.stringify(rec)); }
  if (b.action === 'lockall') {
    await deleteDevices(env, code); rec.devices = 0;
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    return json({ ...(await info(rec, code)), done: 'lockall' });
  }
  if (b.action === 'lang') {
    rec.lang = b.lang === 'ga' ? 'ga' : 'en';
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    return json({ ...(await info(rec, code)), done: 'lang' });
  }
  if (b.action === 'newteacher') {
    await setTeacherKey(env, rec, true);
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    return json({ ...(await info(rec, code)), done: 'newteacher' });
  }
  if (b.action === 'newcode') {
    if (rec.active === false) return json({ ok: false, reason: 'off' }, 403);
    const c2 = await newCode(env, rec.school);
    await deleteDevices(env, code);
    const r2 = { ...rec, code: c2, devices: 0, replaced: code, changed: today() };
    await env.LS_KV.put('code:' + c2, JSON.stringify(r2));
    await env.LS_KV.delete('code:' + code);
    if (r2.tchKey) await env.LS_KV.put('tch:' + r2.tchKey, c2);   // the teacher code stays the same and follows the new class code
    if (r2.plan === 'trial' && !r2.reminded && r2.expires) await queueReminder(env, c2, r2.expires);   // keep the reminder
    // email the new code to the person the code belongs to, so it isn't lost
    const m = newCodeMail(r2.teacher, r2.school, c2, code, r2.limit, r2.expires, new URL(request.url).origin);
    const emailed = r2.email && r2.expires ? await send(env, r2.email, m) : false;
    return json({ ...(await info(r2, c2)), done: 'newcode', old: code, emailed });
  }
  return json(await info(rec, code));
}
