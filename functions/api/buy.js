import { PLANS, planOf, PRICE, demoAllowed, clean, okEmail, stripe, json, schoolOf, plansOpen } from '../_pay.js';

// POST {plan: 'teacher'|'classroom', name, roll, school, email} → {ok, url}: where to send the teacher to pay.
export async function onRequestPost({ request, env }) {
  if (!env.LS_KV) return json({ ok: false, reason: 'not_ready' }, 500);
  if (!plansOpen(env)) return json({ ok: false, reason: 'Teacher and Classroom plans are coming soon. Teachers can start a free 30-day trial now.' }, 503);
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const plan = planOf(b.plan);
  const name = clean(b.name, 60), { roll, school } = schoolOf(b.roll, b.school), email = clean(b.email, 120);
  if (!name) return json({ ok: false, reason: 'Please enter your name.' }, 400);
  if (!okEmail(email)) return json({ ok: false, reason: 'Please check your email address.' }, 400);
  const origin = new URL(request.url).origin;
  if (env.STRIPE_SECRET) {
    const p = {
      mode: 'payment', customer_email: email,
      success_url: origin + '/thanks/?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: origin + '/schools/?cancelled=1#buy',
      'metadata[plan]': plan, 'metadata[name]': name, 'metadata[school]': school, 'metadata[roll]': roll,
      'line_items[0][quantity]': '1',
    };
    if (PLANS[plan].priceId(env)) p['line_items[0][price]'] = PLANS[plan].priceId(env);
    else Object.assign(p, { 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': String(PRICE(env, plan)),
      'line_items[0][price_data][product_data][name]': 'Lámha Suas ' + PLANS[plan].label });
    const s = await stripe(env, 'checkout/sessions', p);
    if (!s || !s.url) return json({ ok: false, reason: 'Payments are not working just now. Please try again later.' }, 502);
    return json({ ok: true, url: s.url });
  }
  if (!demoAllowed(env, request)) return json({ ok: false, reason: 'Card payments are not open yet. Please email hello@lamhasuas.ie.' }, 503);
  const sid = 'demo_' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  await env.LS_KV.put('demo:' + sid, JSON.stringify({ plan, name, school, roll, email, amount: PRICE(env, plan), paid: false }), { expirationTtl: 24 * 3600 });
  return json({ ok: true, url: '/pay-demo/?s=' + sid });
}
