import { isAdmin, json, norm, nextAugust31, today, countDevices } from '../../_auth.js';
// GET: list every school code.  POST {action:'create'|'update', ...}: add or change one.
const STOP = new Set(['SCOIL','SCOILE','NATIONAL','SCHOOL','NS','N','S','ST','SAINT','THE','OF','AND','PRIMARY','JUNIOR','SENIOR','GAELSCOIL','CHOLMCILLE','NA','AN','BOYS','GIRLS','MIXED']);
function prefix(name) {
  const words = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
  const w = words.find(x => !STOP.has(x) && x.length >= 3) || words[0] || 'SCOIL';
  return w.slice(0, 5).padEnd(4, 'X');
}
export async function onRequest({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false, reason: 'signin' }, 401);
  if (!env.LS_KV) return json({ ok: false, reason: 'no_kv' }, 500);
  if (request.method === 'GET') {
    const out = []; let cursor;
    do {
      const l = await env.LS_KV.list({ prefix: 'code:', cursor });
      for (const k of l.keys) { const r = await env.LS_KV.get(k.name, 'json'); if (r) { r.devices = await countDevices(env, r.code); out.push(r); } }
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
    let code = '';
    for (let i = 0; i < 20 && !code; i++) {
      const c = prefix(school) + '-' + String(1000 + Math.floor(Math.random() * 9000));
      if (!(await env.LS_KV.get('code:' + c))) code = c;
    }
    const rec = { code, school, roll: clean(b.roll, 12).toUpperCase(), email: clean(b.email, 120), plan: clean(b.plan, 20) || 'school',
      limit: Math.max(0, Math.min(5000, parseInt(b.limit, 10) || 0)), devices: 0, active: true,
      expires: /^\d{4}-\d{2}-\d{2}$/.test(b.expires || '') ? b.expires : nextAugust31(), created: today(), note: clean(b.note, 200) };
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    return json({ ok: true, code: rec });
  }
  if (b.action === 'update') {
    const code = norm(b.code), rec = await env.LS_KV.get('code:' + code, 'json');
    if (!rec) return json({ ok: false, reason: 'No such code' }, 404);
    if ('active' in b) rec.active = !!b.active;
    if ('limit' in b) rec.limit = Math.max(0, Math.min(5000, parseInt(b.limit, 10) || 0));
    if ('expires' in b && /^\d{4}-\d{2}-\d{2}$/.test(b.expires)) rec.expires = b.expires;
    if ('school' in b && clean(b.school, 80)) rec.school = clean(b.school, 80);
    if (b.resetDevices) {
      let cursor;
      do {
        const l = await env.LS_KV.list({ prefix: `dev:${code}:`, cursor });
        await Promise.all(l.keys.map(k => env.LS_KV.delete(k.name)));
        cursor = l.list_complete ? null : l.cursor;
      } while (cursor);
      rec.devices = 0;
    }
    await env.LS_KV.put('code:' + code, JSON.stringify(rec));
    return json({ ok: true, code: rec });
  }
  return json({ ok: false, reason: 'Unknown action' }, 400);
}
