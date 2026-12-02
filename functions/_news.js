import { sig } from './_auth.js';

// News emails need double opt-in: a teacher ticks the box (never ticked for them), then confirms from an email.
// Pending:   newsp:<key> -> {email, name, school, roll, asked}   (30 days)
// Confirmed: news:<key>  -> {email, name, school, roll, asked, confirmed}
// Nothing is ever sent to the list without Aidan sending it himself.
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = s => { try { return decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')))); } catch (e) { return ''; } };
export const newsKey = async (env, email) => (await sig(env, 'newskey:' + email)).slice(0, 24);
export const newsToken = async (env, email) => (await sig(env, 'newstok:' + email)).slice(0, 24);
export async function newsLinks(env, origin, email) {
  const q = 'e=' + b64(email) + '&t=' + (await newsToken(env, email));
  return { confirm: origin + '/api/news?' + q, off: origin + '/api/news?' + q + '&off=1' };
}
