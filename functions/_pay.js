import { newCode, newManagerKey, managerHash, setTeacherKey, today, json } from './_auth.js';
import { send, purchaseMail } from './_mail.js';
import { SCHOOLS } from './_schools.js';

// Plans bought by card: Teacher (3 devices) and Classroom (a full class set).
// With STRIPE_SECRET set, payments go through Stripe Checkout. Without it, the test site uses a
// pretend checkout page so the whole flow can be tried; that never runs on lamhasuas.ie.
export const PLANS = {
  teacher:   { name: 'Teacher plan',   label: 'Teacher plan (3 devices, to 31 August)',     price: env => Math.max(100, parseInt(env.TEACHER_PRICE_CENTS, 10) || 2900),   limit: env => Math.max(1, parseInt(env.TEACHER_DEVICES, 10) || 3),    priceId: env => env.STRIPE_PRICE_ID },
  classroom: { name: 'Classroom plan', label: 'Classroom plan (30 devices, to 31 August)',  price: env => Math.max(100, parseInt(env.CLASSROOM_PRICE_CENTS, 10) || 4900), limit: env => Math.max(1, parseInt(env.CLASSROOM_DEVICES, 10) || 30), priceId: env => env.STRIPE_PRICE_ID_CLASSROOM },
};
// Teacher and Classroom plans can be bought only when PLANS_OPEN is 1 (until then they show as coming soon)
export const plansOpen = env => env.PLANS_OPEN === '1';
export const planOf = p => (PLANS[p] ? p : 'teacher');
export const PRICE = (env, p = 'teacher') => PLANS[planOf(p)].price(env);
export const LIMIT = (env, p = 'teacher') => PLANS[planOf(p)].limit(env);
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
// A roll number (given, or typed into the School box) becomes the school's official name.
export function schoolOf(rollIn, schoolIn) {
  const norm = v => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  let roll = norm(rollIn), school = clean(schoolIn, 80);
  if (!SCHOOLS[roll] && /^\d{5}[A-Z]$/.test(norm(school)) && SCHOOLS[norm(school)]) roll = norm(school);
  if (!SCHOOLS[roll]) return { roll: '', school };
  if (!school || norm(school) === roll) school = SCHOOLS[roll][0];
  return { roll, school };
}

export async function fulfil(env, sid, info) {
  const done = await env.LS_KV.get('order:' + sid, 'json');
  if (done) {
    const k = await env.LS_KV.get('ordkey:' + sid);
    const rec = await env.LS_KV.get('code:' + done.code, 'json');
    const pl = rec ? planOf(rec.plan) : 'teacher';
    return { code: done.code, teacherCode: rec ? rec.tchKey || '' : '', managerKey: k || '', expires: rec ? rec.expires : '', limit: rec ? rec.limit : 0, plan: pl, planName: PLANS[pl].name, emailed: !!(rec && rec.emailed), again: true };
  }
  const name = clean(info.name, 60), { roll, school } = schoolOf(info.roll, info.school);
  const plan = planOf(info.plan);
  const code = await newCode(env, school || name || 'Teacher');
  const mkey = newManagerKey();
  const rec = { code, school: school || PLANS[plan].name, teacher: name, roll, email: clean(info.email, 120), plan,
    limit: LIMIT(env, plan), devices: 0, active: true, expires: teacherExpiry(), created: today(),
    note: `Bought online${info.amount ? ' · €' + (info.amount / 100).toFixed(2) : ''}${info.demo ? ' · TEST payment' : ''}`,
    order: sid, lang: 'en', mgrHash: await managerHash(env, mkey), mgrKey: mkey };
  const teacherCode = await setTeacherKey(env, rec);
  await env.LS_KV.put('code:' + code, JSON.stringify(rec));
  await env.LS_KV.put('order:' + sid, JSON.stringify({ code, created: today() }));
  await env.LS_KV.put('ordkey:' + sid, mkey, { expirationTtl: 7 * 24 * 3600 });   // the thanks page can show it again for a week
  // email the code and manager key to the receipt address (once: a repeat visit returns early above)
  const m = purchaseMail(name, PLANS[plan].name, code, rec.limit, rec.expires, mkey, info.origin, teacherCode);
  const emailed = await send(env, rec.email, m);
  if (emailed) { rec.emailed = today(); await env.LS_KV.put('code:' + code, JSON.stringify(rec)); }
  return { code, teacherCode, managerKey: mkey, expires: rec.expires, limit: rec.limit, plan, planName: PLANS[plan].name, emailed };
}

export { json };
