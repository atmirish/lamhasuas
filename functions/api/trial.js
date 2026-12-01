import { newCode, newManagerKey, managerHash, today, json, sig } from '../_auth.js';
import { clean, okEmail } from '../_pay.js';
import { SCHOOLS } from '../_schools.js';

// Free trial for teachers: POST {name, school, roll, email, teacher:true} → {ok, code, expires, limit}
// One trial per teacher (per email address). Any number of teachers in a school can try it. No payment, no pupil details.
export const TRIAL_DAYS = env => Math.max(1, Math.min(90, parseInt(env.TRIAL_DAYS, 10) || 30));
export const TRIAL_DEVICES = env => Math.max(1, parseInt(env.TRIAL_DEVICES, 10) || 30);
const addDays = (n, d = new Date()) => new Date(d.getTime() + n * 86400000).toISOString().slice(0, 10);
const normRoll = r => String(r || '').toUpperCase().replace(/[^0-9A-Z]/g, '');

async function sendMail(env, to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;     // email is optional: the code is always shown on screen
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, reply_to: env.MAIL_REPLY || undefined }) });
    return r.ok;
  } catch (e) { return false; }
}
const nice = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export async function onRequestPost({ request, env }) {
  if (!env.LS_KV) return json({ ok: false, reason: 'The free trial is not open just yet. Please email hello@lamhasuas.ie.' }, 500);
  let b = {};
  try { b = await request.json(); } catch (e) {}
  if (b.website) return json({ ok: false, reason: 'Something went wrong. Please try again.' }, 400);   // hidden field: only robots fill it in
  const name = clean(b.name, 60), school = clean(b.school, 80), roll = normRoll(b.roll), email = clean(b.email, 120).toLowerCase();
  if (!name) return json({ ok: false, reason: 'Please enter your name.' }, 400);
  if (!school) return json({ ok: false, reason: "Please enter your school's name." }, 400);
  if (!/^\d{5}[A-Z]$/.test(roll)) return json({ ok: false, reason: "Please check the school's roll number. It is 5 numbers and a letter, like 12345A." }, 400);
  const known = SCHOOLS[roll];
  if (!known) return json({ ok: false, reason: "We can't find that roll number on the Department of Education's list of primary schools. Please check it, or email hello@lamhasuas.ie." }, 400);
  if (!okEmail(email)) return json({ ok: false, reason: 'Please check your email address.' }, 400);
  if (b.teacher !== true) return json({ ok: false, reason: 'The free trial is for teachers. Please tick the box to say you teach at this school.' }, 400);

  // limits per internet connection, per day. A whole school usually shares one connection, so these are generous:
  // up to 20 trials made, and up to 60 sends of the form in all (mistakes included), which still stops robots.
  const ip = request.headers.get('CF-Connecting-IP') || 'x';
  const ipTag = (await sig(env, 'ip:' + ip)).slice(0, 16) + ':' + today();
  const sendKey = 'trialsend:' + ipTag, madeKey = 'trialmade:' + ipTag;
  const sends = parseInt(await env.LS_KV.get(sendKey), 10) || 0, made = parseInt(await env.LS_KV.get(madeKey), 10) || 0;
  if (sends >= 60 || made >= 20) return json({ ok: false, reason: 'Too many free trials have been asked for from this connection today. Please try again tomorrow, or email hello@lamhasuas.ie.' }, 429);
  await env.LS_KV.put(sendKey, String(sends + 1), { expirationTtl: 2 * 86400 });

  const rollKey = 'trialroll:' + roll, mailKey = 'trialmail:' + (await sig(env, 'mail:' + email)).slice(0, 24);
  if (await env.LS_KV.get(mailKey))
    return json({ ok: false, reason: 'already', message: "You've already had a free trial with this email address. If you've lost your code, or you'd like more time, email hello@lamhasuas.ie and we'll help." }, 409);

  // verified: the teacher's email is at the school's own email domain, or is the school's own address
  const tag = known[2] || '', dom = email.split('@')[1] || '';
  let verified = false;
  if (tag.startsWith('d:')) verified = dom === tag.slice(2) || dom.endsWith('.' + tag.slice(2));
  else if (tag.startsWith('h:')) {
    const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email)))).map(x => x.toString(16).padStart(2, '0')).join('');
    verified = h.slice(0, 16) === tag.slice(2);
  }
  const code = await newCode(env, known[0]);
  const expires = addDays(TRIAL_DAYS(env) - 1);
  const rec = { code, school: known[0], schoolTyped: school, county: known[1], verified, teacher: name, roll, email, plan: 'trial', limit: TRIAL_DEVICES(env), devices: 0, active: true,
    expires, created: today(), note: `Free ${TRIAL_DAYS(env)}-day trial · ${verified ? 'email verified ✓' : 'email not verified'}`, lang: 'en', mgrHash: await managerHash(env, newManagerKey()) };
  await env.LS_KV.put('code:' + code, JSON.stringify(rec));
  const prev = await env.LS_KV.get(rollKey, 'json');                // how many teachers at this school have tried it (for the admin page)
  const codes = (prev && (prev.codes || (prev.code ? [prev.code] : []))) || [];
  codes.push(code);
  await env.LS_KV.put(rollKey, JSON.stringify({ codes, created: (prev && prev.created) || today() }));
  await env.LS_KV.put(mailKey, JSON.stringify({ code, created: today() }));

  await env.LS_KV.put(madeKey, String(made + 1), { expirationTtl: 2 * 86400 });
  const emailed = await sendMail(env, email, 'Your Lámha Suas free trial code',
    `Hello ${name},\n\nThanks for trying Lámha Suas with your class.\n\nYour class code is: ${code}\n\n` +
    `It unlocks every game in every subject on up to ${rec.limit} devices until ${nice(expires)}.\n\n` +
    `To use it, go to lamhasuas.ie/unlock on each computer, tablet or whiteboard and type the code in once.\n\n` +
    `If you'd like to keep every game after your trial, you can buy a Teacher plan at lamhasuas.ie/schools.\n\nLámha Suas\nhello@lamhasuas.ie`);
  return json({ ok: true, code, school: known[0], verified, expires, expiresText: nice(expires), limit: rec.limit, emailed });
}
