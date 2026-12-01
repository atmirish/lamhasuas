// Temporary test-site check: says only whether the email settings are present (never their values).
export async function onRequestGet({ env }) {
  return new Response(JSON.stringify({ key: !!env.RESEND_API_KEY, from: !!env.MAIL_FROM, reply: !!env.MAIL_REPLY, kv: !!env.LS_KV }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
