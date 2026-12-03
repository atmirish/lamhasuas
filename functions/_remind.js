import { today } from './_auth.js';
import { PRICE, LIMIT, plansOpen } from './_pay.js';
import { send, reminderMail, addDays } from './_mail.js';

// "Your trial ends in a week" emails.
// When a trial is made, its code goes on the list for the day 7 days before it ends (key remindday:<date>).
// Once a day, the first visit to the site that calls /api/... sends that day's reminders (see _middleware.js),
// so no separate scheduled job is needed. Any days missed since the last run are caught up, up to 14 days back.
export const REMIND_BEFORE = 7;
const fmt = c => (c / 100).toFixed(2).replace(/\.00$/, '');

export async function queueReminder(env, code, expires) {
  const day = addDays(-REMIND_BEFORE, expires);
  if (day <= today()) return;                         // trial too short for a week's notice
  const key = 'remindday:' + day;
  const list = (await env.LS_KV.get(key, 'json')) || [];
  if (!list.includes(code)) list.push(code);
  await env.LS_KV.put(key, JSON.stringify(list), { expirationTtl: 120 * 86400 });
}

// Send reminders for every day after the last run, up to `upTo` (normally today).
// With record:false (used by the test check) the last-run date is left alone.
export async function runReminders(env, upTo = today(), record = true, origin) {
  const last = (await env.LS_KV.get('remind:last')) || addDays(-1, upTo);
  let day = last >= upTo ? upTo : addDays(1, last);
  if (day < addDays(-14, upTo)) day = addDays(-14, upTo);
  const p = { open: plansOpen(env), tp: fmt(PRICE(env, 'teacher')), tl: LIMIT(env, 'teacher'), cp: fmt(PRICE(env, 'classroom')), cl: LIMIT(env, 'classroom') };
  let sent = 0, skipped = 0;
  for (; day <= upTo; day = addDays(1, day)) {
    const list = (await env.LS_KV.get('remindday:' + day, 'json')) || [];
    for (const code of list) {
      const rec = await env.LS_KV.get('code:' + code, 'json');
      // skip codes that were replaced, switched off, already reminded, or are no longer a trial
      if (!rec || rec.plan !== 'trial' || rec.active === false || rec.reminded || !rec.email) { skipped++; continue; }
      const m = reminderMail(rec.teacher || 'there', code, rec.expires, p, origin);
      if (await send(env, rec.email, m)) {
        rec.reminded = today();
        await env.LS_KV.put('code:' + code, JSON.stringify(rec));
        sent++;
      }
    }
  }
  if (record) await env.LS_KV.put('remind:last', upTo, { expirationTtl: 60 * 86400 });
  return { sent, skipped };
}

// Called on API visits: runs at most once a day.
export async function remindIfDue(env, origin) {
  if (!env.LS_KV || !env.RESEND_API_KEY) return;
  const t = today();
  if ((await env.LS_KV.get('remind:last')) === t) return;
  if (await env.LS_KV.get('remind:lock')) return;
  await env.LS_KV.put('remind:lock', '1', { expirationTtl: 300 });   // stops two visits running it together
  try { await runReminders(env, t, true, origin); } finally { await env.LS_KV.delete('remind:lock'); }
}
