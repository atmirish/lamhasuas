// TEMPORARY, test site only: run the reminders as if it were ?asof=YYYY-MM-DD. Removed after testing.
import { json } from '../_auth.js';
import { live } from '../_pay.js';
import { runReminders } from '../_remind.js';
export async function onRequestGet({ request, env }) {
  const asof = new URL(request.url).searchParams.get('asof') || '';
  if (live(request) || !/^\d{4}-\d{2}-\d{2}$/.test(asof)) return json({ ok: false }, 404);
  return json({ ok: true, asof, ...(await runReminders(env, asof, false)) });
}
