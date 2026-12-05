import { queueReminder } from '../../_remind.js';
import { isAdmin, json, norm, nextAugust31, today, countDevices, newCode, newManagerKey, managerHash, deleteDevices, sig, setTeacherKey } from '../../_auth.js';
// GET: list every school code.  POST {action:'create'|'update'|'delete', ...}: add, change or delete one.
// never send the manager key's hash to the page (the key itself, mgrKey, is shown to the admin only)
const safe = r => { const o = { ...r, hasManagerKey: !!r.mgrHash }; delete o.mgrHash; return o; };

export async function onRequest({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false, reason: 'signin' }, 401);
  if (!env.LS_KV) return json({ ok: false, reason: 'no_kv' }, 500);
  if (request.method === 'GET') {
    const out = []; let cursor;
    do {
      const l = await env.LS_KV.list({ prefix: 'code:', cursor });
      for (const k of l.keys) { const r = await env.LS_KV.get(k.name, 'json'); if (r) {
        if (!r.tchKey && r.code) { await setTeacherKey(env, r); await env.LS_KV.put(k.name, JSON.stringify(r)); }   // older codes get a teacher code
        r.devices = await countDevices(env, r.code); out.push(safe(r)); } }
      cursor = l.list_complete ? null : l.cursor;
    } while (cursor);
    out.sort((a, b) => (b.created || '').localeCompare(a.created || ''));
    return json({ ok: true, codes: out, today: today() });
  }
  if (request.method !== 'POST') return json({ ok: false }, 405);
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const clean = (s, n) => String(s || '').replace(/[<>]/g, '').trim().slice(0, n);
  if (b.action === 'create') {
    const school = clean(b.school, 80);
    if (!school) return json({ ok: false, reason: 'Enter the school name' }, 400);
    const code = await newCode(env, school);
    const mkey = newManagerKey();
    const rec = { code, school, roll: clean(b.roll, 12).toUpperCase(), email: clean(b.email, 120), plan: clean(b.plan, 20) || 'school',
      limit: Math.max(0, Math.min(5000, parseInt(b.limit, 10) || 0)), devices: 0, active: true,
      expires: /^\d{4}-\d{2}-\d{2}$/.test(b.expires || '') ? b.expires : nextAugust31(), created: today(), note: clean(b.note, 200), lang: b.lang === 'ga' ? 'ga' : 'en', mgrHash: await managerHash(env, mkey), mgrKey: mkey };
    await setTeacherKey(env, rec);
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    return json({ ok: true, code: safe(rec), managerKey: mkey, teacherCode: rec.tchKey });
  }
  if (b.action === 'update') {
    const code = norm(b.code), rec = await env.LS_KV.get('code:' + code, 'json');
    if (!rec) return json({ ok: false, reason: 'No such code' }, 404);
    if ('active' in b) rec.active = !!b.active;
    if ('lang' in b) rec.lang = b.lang === 'ga' ? 'ga' : 'en';
    if ('limit' in b) rec.limit = Math.max(0, Math.min(5000, parseInt(b.limit, 10) || 0));
    if ('expires' in b && /^\d{4}-\d{2}-\d{2}$/.test(b.expires) && b.expires !== rec.expires) {
      rec.expires = b.expires;
      // a trial with a new end date gets a fresh "ends in a week" reminder
      if (rec.plan === 'trial') { delete rec.reminded; await queueReminder(env, code, rec.expires); }
    }
    if ('school' in b && clean(b.school, 80)) rec.school = clean(b.school, 80);
    if (b.resetDevices) { await deleteDevices(env, code); rec.devices = 0; }
    let mkey;
    if (b.newManagerKey) { mkey = newManagerKey(); rec.mgrHash = await managerHash(env, mkey); rec.mgrKey = mkey; }
    if (b.newTeacherKey) await setTeacherKey(env, rec, true);
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    return json({ ok: true, code: safe(rec), managerKey: mkey });
  }
  if (b.action === 'wipe') {
    // TEST SITE ONLY: clear every school, device, trial and order record. Keeps TEST-8472 (switched back on),
    // the news list, the free-games choice and the admin sign-in. Refused on the live site.
    const host = new URL(request.url).hostname;
    if (!host.endsWith('.lamhasuas.pages.dev')) return json({ ok: false, reason: 'Only on the test site' }, 403);
    const keep = k => /^(news|config:|admin:|remind:)/.test(k) || k === 'code:TEST-8472';
    let cursor, n = 0;
    do {
      const l = await env.LS_KV.list({ cursor });
      for (const k of l.keys) if (!keep(k.name)) { await env.LS_KV.delete(k.name); if (k.name.startsWith('code:')) n++; }
      cursor = l.list_complete ? null : l.cursor;
    } while (cursor);
    const t = await env.LS_KV.get('code:TEST-8472', 'json');
    if (t) { t.active = true; t.devices = 0; if (t.expires && t.expires < today()) t.expires = nextAugust31(); await setTeacherKey(env, t); await env.LS_KV.put('code:TEST-8472', JSON.stringify(t)); }
    return json({ ok: true, removed: n });
  }
  if (b.action === 'delete') {
    // free trials only: removes the code, its devices and its place in the school's trial count,
    // and lets that email address start a new trial. The news list (their own consent) is left alone.
    const code = norm(b.code), rec = await env.LS_KV.get('code:' + code, 'json');
    if (!rec) return json({ ok: false, reason: 'No such code' }, 404);
    if (rec.plan !== 'trial') return json({ ok: false, reason: 'Only free trials can be deleted. Switch other codes off instead.' }, 400);
    await deleteDevices(env, code);
    await env.LS_KV.delete('code:' + code);
    if (rec.tchKey) await env.LS_KV.delete('tch:' + rec.tchKey);
    if (rec.email) {
      const mk = 'trialmail:' + (await sig(env, 'mail:' + rec.email)).slice(0, 24), m = await env.LS_KV.get(mk, 'json');
      if (!m || m.code === code) await env.LS_KV.delete(mk);
    }
    if (rec.roll) {
      const rk = 'trialroll:' + rec.roll, r = await env.LS_KV.get(rk, 'json');
      if (r) { const codes = (r.codes || []).filter(c => c !== code); if (codes.length) await env.LS_KV.put(rk, JSON.stringify({ ...r, codes })); else await env.LS_KV.delete(rk); }
    }
    return json({ ok: true, deleted: code });
  }
  return json({ ok: false, reason: 'Unknown action' }, 400);
}
