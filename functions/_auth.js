// Shared access helpers.
// Class codes live in Cloudflare KV (binding LS_KV) as  code:<CODE> -> {school, roll, email, plan, limit, devices, expires, active, created}.
// Codes in the LS_CODES env var (or the TEST code when nothing is set) still work, with no device limit.
const TEST_SECRET = 'lamhasuas-test-only-secret-change-me';
const TEST_CODES = { 'TEST-1234': 'test' };          // code -> code id

export function codes(env) {
  try { if (env && env.LS_CODES) return JSON.parse(env.LS_CODES); } catch (e) {}
  return TEST_CODES;
}
export const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([A-Z]{2,6}|.{4})(\d.*)$/, '$1-$2');

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function key(env) {
  return crypto.subtle.importKey('raw', enc.encode((env && env.LS_SECRET) || TEST_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
export async function sig(env, msg) { return b64u(await crypto.subtle.sign('HMAC', await key(env), enc.encode(msg))); }
export function same(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// today's date as YYYY-MM-DD (Irish schools: a code runs to 31 August)
export const today = () => new Date().toISOString().slice(0, 10);
export function nextAugust31(from = new Date()) {
  const y = from.getUTCFullYear(), aug31 = `${y}-08-31`;
  return from.toISOString().slice(0, 10) <= aug31 ? aug31 : `${y + 1}-08-31`;
}

// Look a code up: KV first, then the env/test list. Returns a record or null.
export async function findCode(env, code) {
  if (!code) return null;
  if (env && env.LS_KV) {
    const r = await env.LS_KV.get('code:' + code, 'json');
    if (r) return r;
  }
  const id = codes(env)[code];
  return id ? { code, school: id === 'test' ? 'Test school' : '', limit: 0, devices: 0, active: true, expires: '', env: true } : null;
}
export function usable(rec) {
  if (!rec) return 'none';
  if (rec.active === false) return 'off';
  if (rec.expires && rec.expires < today()) return 'expired';
  return 'ok';
}

// Devices are counted from their own records (dev:<CODE>:<id>), so the count is always true.
export async function countDevices(env, code) {
  let n = 0, cursor;
  do {
    const l = await env.LS_KV.list({ prefix: `dev:${code}:`, cursor });
    n += l.keys.length; cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
  return n;
}
export function parseToken(tok) {
  const p = String(tok || '').split('.');
  return p.length === 5 && p[0] === 'v2' ? { code: p[2], dev: p[3] } : null;
}

export async function makeToken(env, code, dev, expires) {
  let exp = Math.floor(Date.now() / 1000) + 365 * 86400;
  if (expires) exp = Math.min(exp, Math.floor(Date.parse(expires + 'T23:59:59Z') / 1000));
  return `v2.${exp}.${code}.${dev}.${await sig(env, ['v2', exp, code, dev].join('.'))}`;
}
// Returns the code's record when the cookie is good and the code is still on, else null.
export async function checkToken(env, tok) {
  const p = String(tok || '').split('.');
  if (p.length !== 5 || p[0] !== 'v2') return null;
  const [, exp, code, dev, s] = p;
  if (!same(await sig(env, ['v2', exp, code, dev].join('.')), s)) return null;
  const rec = await findCode(env, code);
  if (usable(rec) !== 'ok') return null;
  // the cookie runs out with the code's end date; if the admin has since moved that date later, the device keeps working
  if (+exp < Date.now() / 1000 && !(rec.expires && Date.parse(rec.expires + 'T23:59:59Z') / 1000 > +exp)) return null;
  if (env && env.LS_KV && !rec.env && !(await env.LS_KV.get(`dev:${code}:${dev}`))) return null;   // device was locked or reset
  return rec;
}
export function cookie(req, name) {
  const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
export const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });

// Admin: the LS_ADMIN env var is the admin key. The cookie holds a signature of it, never the key itself.
export async function isAdmin(env, req) {
  if (!env || !env.LS_ADMIN) return false;
  return same(cookie(req, 'ls_admin'), await sig(env, 'admin:' + env.LS_ADMIN));
}

// ---- codes and school manager keys ----
const STOP = new Set(['SCOIL','SCOILE','NATIONAL','SCHOOL','NS','N','S','ST','SAINT','THE','OF','AND','PRIMARY','JUNIOR','SENIOR','GAELSCOIL','NA','AN','BOYS','GIRLS','MIXED']);
export function prefix(name) {
  const words = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
  const w = words.find(x => !STOP.has(x) && x.length >= 3) || words[0] || 'SCOIL';
  return w.slice(0, 5).padEnd(4, 'X');
}
export async function newCode(env, school) {
  for (let i = 0; i < 30; i++) {
    const c = prefix(school) + '-' + String(1000 + Math.floor(Math.random() * 9000));
    if (!(await env.LS_KV.get('code:' + c))) return c;
  }
  throw new Error('no free code');
}
const KEYCH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';            // no 0/O, 1/I/L
export function newManagerKey() {
  const b = crypto.getRandomValues(new Uint8Array(10));
  const k = Array.from(b, x => KEYCH[x % KEYCH.length]).join('');
  return k.slice(0, 5) + '-' + k.slice(5);
}
export const normKey = k => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{5})(.+)$/, '$1-$2');
export async function managerHash(env, key) { return sig(env, 'mgr:' + normKey(key)); }
export async function deleteDevices(env, code) {
  let cursor;
  do {
    const l = await env.LS_KV.list({ prefix: `dev:${code}:`, cursor });
    await Promise.all(l.keys.map(k => env.LS_KV.delete(k.name)));
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
}

// ---- teacher codes: a second code for teacher-only things (the classroom tools). Never typed into pupils' devices. ----
// Stored on the code record as tchKey, with a lookup  tch:<KEY> -> class code.
export const normTeacher = k => { const s = String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^TCH/, ''); return s ? 'TCH-' + s : ''; };
export function newTeacherKey() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return 'TCH-' + Array.from(b, x => KEYCH[x % KEYCH.length]).join('');
}
// give a record a teacher code (or a new one), and point the lookup at its class code. Does not save the record.
export async function setTeacherKey(env, rec, fresh = false) {
  if (rec.tchKey && !fresh) { await env.LS_KV.put('tch:' + rec.tchKey, rec.code); return rec.tchKey; }
  if (rec.tchKey) await env.LS_KV.delete('tch:' + rec.tchKey);
  let k;
  for (let i = 0; i < 20; i++) { k = newTeacherKey(); if (!(await env.LS_KV.get('tch:' + k))) break; }
  rec.tchKey = k;
  await env.LS_KV.put('tch:' + k, rec.code);
  return k;
}
const tkh = async (env, key) => (await sig(env, 'tk:' + normTeacher(key))).slice(0, 12);
export async function makeTeacherToken(env, code, key, expires) {
  let exp = Math.floor(Date.now() / 1000) + 365 * 86400;
  if (expires) exp = Math.min(exp, Math.floor(Date.parse(expires + 'T23:59:59Z') / 1000));
  const kh = await tkh(env, key);
  return `t1.${exp}.${code}.${kh}.${await sig(env, ['t1', exp, code, kh].join('.'))}`;
}
// the teacher cookie is good while the code is on and its teacher code hasn't been changed
export async function checkTeacher(env, tok) {
  const p = String(tok || '').split('.');
  if (p.length !== 5 || p[0] !== 't1') return null;
  const [, exp, code, kh, s] = p;
  if (!same(await sig(env, ['t1', exp, code, kh].join('.')), s)) return null;
  const rec = await findCode(env, code);
  if (usable(rec) !== 'ok' || !rec.tchKey) return null;
  if (+exp < Date.now() / 1000 && !(rec.expires && Date.parse(rec.expires + 'T23:59:59Z') / 1000 > +exp)) return null;
  if (!same(kh, await tkh(env, rec.tchKey))) return null;
  return rec;
}
