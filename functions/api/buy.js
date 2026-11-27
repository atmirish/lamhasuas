import { PRICE, demoAllowed, clean, okEmail, stripe, json } from '../_pay.js';

// POST {name, school, email} → {ok, url}: where to send the teacher to pay.
export async function onRequestPost({ request, env }) {
  if (!env.LS_KV) return json({ ok: false, reason: 'not_ready' }, 500);
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const name = clean(b.name, 60), school = clean(b.school, 80), email = clean(b.email, 120);
  if (!name) return json({ ok: false, reason: 'Please enter your name.' }, 400);
  if (!okEmail(email)) return json({ ok: false, reason: 'Please check your email address.' }, 400);
  const origin = new URL(request.url).origin;
  if (env.STRIPE_SECRET) {
    const p = {
      mode: 'payment', customer_email: email,
      success_url: origin + '/thanks/?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: origin + '/schools/?cancelled=1#teacher',
      'metadata[plan]': 'teacher', 'metadata[name]': name, 'metadata[school]': school,
      'line_items[0][quantity]': '1',
    };
    if (env.STRIPE_PRICE_ID) p['line_items[0][price]'] = env.STRIPE_PRICE_ID;
    else Object.assign(p, { 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': String(PRICE(env)),
      'line_items[0][price_data][product_data][name]': 'Lámha Suas Teacher plan (one classroom, to 31 August)' });
    const s = await stripe(env, 'checkout/sessions', p);
    if (!s || !s.url) return json({ ok: false, reason: 'Payments are not working just now. Please try again later.' }, 502);
    return json({ ok: true, url: s.url });
  }
  if (!demoAllowed(env, request)) return json({ ok: false, reason: 'Card payments are not open yet. Please email hello@lamhasuas.ie.' }, 503);
  const sid = 'demo_' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  await env.LS_KV.put('demo:' + sid, JSON.stringify({ name, school, email, amount: PRICE(env), paid: false }), { expirationTtl: 24 * 3600 });
  return json({ ok: true, url: '/pay-demo/?s=' + sid });
}
