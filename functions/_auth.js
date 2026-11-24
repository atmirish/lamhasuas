// Shared access helpers. TEST values are used only when the env vars are not set.
const TEST_SECRET = 'lamhasuas-test-only-secret-change-me';
const TEST_CODES = { 'TEST-1234': 'test' };          // code -> code id

export function codes(env) {
  try { if (env && env.LS_CODES) return JSON.parse(env.LS_CODES); } catch (e) {}
  return TEST_CODES;
}
export const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.+)$/, '$1-$2');

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function key(env) {
  return crypto.subtle.importKey('raw', enc.encode((env && env.LS_SECRET) || TEST_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function sig(env, msg) { return b64u(await crypto.subtle.sign('HMAC', await key(env), enc.encode(msg))); }

export async function makeToken(env, id, days = 365) {
  const exp = Math.floor(Date.now() / 1000) + days * 86400;
  return `v1.${exp}.${id}.${await sig(env, exp + '.' + id)}`;
}
export async function checkToken(env, tok) {
  const p = String(tok || '').split('.');
  if (p.length !== 4 || p[0] !== 'v1') return false;
  const [, exp, id, s] = p;
  if (+exp < Date.now() / 1000) return false;
  if (!Object.values(codes(env)).includes(id)) return false;      // revoked code -> locked again
  const good = await sig(env, exp + '.' + id);
  if (good.length !== s.length) return false;
  let d = 0; for (let i = 0; i < s.length; i++) d |= good.charCodeAt(i) ^ s.charCodeAt(i);
  return d === 0;
}
export function cookie(req, name) {
  const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
