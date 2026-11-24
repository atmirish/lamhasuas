export async function onRequestPost() {
  return new Response('{"ok":true}', { headers: { 'content-type': 'application/json', 'cache-control': 'no-store',
    'set-cookie': 'ls_access=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' } });
}
