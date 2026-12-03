import { FREECAT } from './_freecat.js';

// Which games are free in each app. Set on the admin page (KV key config:free); the default is in _freecat.js.
const KNOWN = Object.fromEntries(FREECAT.apps.map(a => [a.path, new Set(a.games.map(g => g[0]))]));
export function cleanFree(m) {
  const out = {};
  for (const path of Object.keys(KNOWN)) {
    const list = Array.isArray(m && m[path]) ? m[path] : FREECAT.default[path] || [];
    out[path] = [...new Set(list.map(String).filter(k => KNOWN[path].has(k)))];
  }
  return out;
}
export async function getFree(env) {
  let m = null;
  try { m = env.LS_KV ? await env.LS_KV.get('config:free', { type: 'json', cacheTtl: 60 }) : null; } catch (e) {}
  return cleanFree(m || FREECAT.default);
}
