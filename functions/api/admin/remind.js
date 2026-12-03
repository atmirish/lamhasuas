import { isAdmin, json } from '../../_auth.js';
import { runReminders } from '../../_remind.js';

// Admin: send any "trial ends in a week" emails that are due now (they also go out by themselves once a day).
export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(env, request))) return json({ ok: false }, 401);
  if (!env.LS_KV) return json({ ok: false, reason: 'unavailable' }, 503);
  return json({ ok: true, ...(await runReminders(env, undefined, true, new URL(request.url).origin)) });
}
