import { newCode, newManagerKey, managerHash, today, json } from './_auth.js';

// Teacher plan: one classroom, bought by card.
// With STRIPE_SECRET set, payments go through Stripe Checkout. Without it, the test site uses a
// pretend checkout page so the whole flow can be tried; that never runs on lamhasuas.ie.
export const PRICE = env => Math.max(100, parseInt(env.TEACHER_PRICE_CENTS, 10) || 2900);
export const LIMIT = env => Math.max(1, parseInt(env.TEACHER_DEVICES, 10) || 3);
export const live = req => /(^|\.)lamhasuas\.ie$/i.test(new URL(req.url).hostname);
export const demoAllowed = (env, req) => !env.STRIPE_SECRET && !live(req);
export const clean = (s, n) => String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
export const okEmail = e => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e || '');

// bought from June on: the plan runs to the end of the next school year
export function teacherExpiry(d = new Date()) {
  const y = d.getUTCFullYear();
  return d.getUTCMonth() >= 5 ? `${y + 1}-08-31` : `${y}-08-31`;
}

export async function stripe(env, path, params, method = 'POST') {
  const body = params ? new URLSearchParams(params).toString() : undefined;
  const r = await fetch('https://api.stripe.com/v1/' + path, { method,
    headers: { authorization: 'Bearer ' + env.STRIPE_SECRET, 'content-type': 'application/x-www-form-urlencoded' }, body });
  return r.json();
}

// Make the code for a paid order once, whoever asks first (the thanks page or Stripe's webhook).
export async function fulfil(env, sid, info) {
  const done = await env.LS_KV.get('order:' + sid, 'json');
  if (done) {
    const k = await env.LS_KV.get('ordkey:' + sid);
    const rec = await env.LS_KV.get('code:' + done.code, 'json');
    return { code: done.code, managerKey: k || '', expires: rec ? rec.expires : '', limit: rec ? rec.limit : 0, again: true };
  }
  const name = clean(info.name, 60), school = clean(info.school, 80);
  const code = await newCode(env, school || name || 'Teacher');
  const mkey = newManagerKey();
  const rec = { code, school: school || 'Teacher plan', teacher: name, roll: '', email: clean(info.email, 120), plan: 'teacher',
    limit: LIMIT(env), devices: 0, active: true, expires: teacherExpiry(), created: today(),
    note: `Bought online${info.amount ? ' · €' + (info.amount / 100).toFixed(2) : ''}${info.demo ? ' · TEST payment' : ''}`,
    order: sid, lang: 'en', mgrHash: await managerHash(env, mkey) };
  await env.LS_KV.put('code:' + code, JSON.stringify(rec));
  await env.LS_KV.put('order:' + sid, JSON.stringify({ code, created: today() }));
  await env.LS_KV.put('ordkey:' + sid, mkey, { expirationTtl: 7 * 24 * 3600 });   // the thanks page can show it again for a week
  return { code, managerKey: mkey, expires: rec.expires, limit: rec.limit };
}

export { json };
