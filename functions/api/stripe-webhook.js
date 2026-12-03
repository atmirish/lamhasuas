import { fulfil, PLANS, json } from '../_pay.js';

// Stripe calls this when a checkout finishes, so the code is made even if the teacher
// closes the page before coming back. Signed with STRIPE_WEBHOOK_SECRET.
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

async function verify(secret, header, body) {
  const parts = Object.fromEntries(String(header || '').split(',').map(p => p.split('=')).filter(p => p.length === 2 && p[0] !== 'v1'));
  const sigs = String(header || '').split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  const t = parseInt(parts.t, 10);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = hex(await crypto.subtle.sign('HMAC', k, enc.encode(`${t}.${body}`)));
  return sigs.some(s => s.length === want.length && [...s].reduce((a, c, i) => a | (c.charCodeAt(0) ^ want.charCodeAt(i)), 0) === 0);
}

export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_WEBHOOK_SECRET || !env.LS_KV) return json({ ok: false }, 404);
  const body = await request.text();
  if (!(await verify(env.STRIPE_WEBHOOK_SECRET, request.headers.get('stripe-signature'), body))) return json({ ok: false }, 400);
  let ev = {};
  try { ev = JSON.parse(body); } catch (e) { return json({ ok: false }, 400); }
  const s = ev.data && ev.data.object;
  if (ev.type === 'checkout.session.completed' && s && s.payment_status === 'paid' && PLANS[(s.metadata || {}).plan]) {
    const m = s.metadata || {}, email = (s.customer_details && s.customer_details.email) || s.customer_email || '';
    await fulfil(env, s.id, { plan: m.plan, name: m.name, school: m.school, roll: m.roll, email, amount: s.amount_total, origin: new URL(request.url).origin });
  }
  return json({ ok: true });
}
