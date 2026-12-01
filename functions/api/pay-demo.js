import { demoAllowed, json } from '../_pay.js';

// Test site only: the pretend checkout. GET ?s= shows the order, POST {s} marks it paid.
export async function onRequest({ request, env }) {
  if (!demoAllowed(env, request) || !env.LS_KV) return json({ ok: false }, 404);
  let s = new URL(request.url).searchParams.get('s') || '';
  if (request.method === 'POST') { try { s = (await request.json()).s || ''; } catch (e) {} }
  if (!/^demo_[a-f0-9]{20}$/.test(s)) return json({ ok: false }, 404);
  const d = await env.LS_KV.get('demo:' + s, 'json');
  if (!d) return json({ ok: false, reason: 'expired' }, 404);
  if (request.method === 'POST') { d.paid = true; await env.LS_KV.put('demo:' + s, JSON.stringify(d), { expirationTtl: 24 * 3600 }); }
  return json({ ok: true, plan: d.plan || 'teacher', email: d.email, name: d.name, amount: d.amount, paid: d.paid });
}
