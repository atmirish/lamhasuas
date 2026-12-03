import { stripe, fulfil, demoAllowed, json } from '../_pay.js';

// GET ?session_id= → the class code for a paid order (made the first time it is asked for).
export async function onRequestGet({ request, env }) {
  if (!env.LS_KV) return json({ ok: false, reason: 'not_ready' }, 500);
  const sid = new URL(request.url).searchParams.get('session_id') || '';
  if (/^demo_[a-f0-9]{20}$/.test(sid)) {
    if (!demoAllowed(env, request)) return json({ ok: false, reason: 'none' }, 404);
    const d = await env.LS_KV.get('demo:' + sid, 'json');
    const done = await env.LS_KV.get('order:' + sid);
    if (!done && !(d && d.paid)) return json({ ok: false, reason: 'unpaid' }, 402);
    const r = await fulfil(env, sid, { ...(d || {}), demo: true, origin: new URL(request.url).origin });
    return json({ ok: true, ...r, email: d ? d.email : '', test: true });
  }
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(sid) || !env.STRIPE_SECRET) return json({ ok: false, reason: 'none' }, 404);
  const s = await stripe(env, 'checkout/sessions/' + sid, null, 'GET');
  if (!s || s.id !== sid) return json({ ok: false, reason: 'none' }, 404);
  if (s.payment_status !== 'paid') return json({ ok: false, reason: 'unpaid' }, 402);
  const m = s.metadata || {}, email = (s.customer_details && s.customer_details.email) || s.customer_email || '';
  const r = await fulfil(env, sid, { plan: m.plan, name: m.name, school: m.school, roll: m.roll, email, amount: s.amount_total, origin: new URL(request.url).origin });
  return json({ ok: true, ...r, email });
}
