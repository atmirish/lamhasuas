import { same, today } from '../_auth.js';
import { newsKey, newsToken, newsLinks, unb64 } from '../_news.js';

// GET /api/news?e=..&t=..        confirms a news sign-up (the link in the trial email)
// GET /api/news?e=..&t=..&off=1  takes the address off the news list
const page = (title, body) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Lámha Suas</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;background:#fff8ea;color:#16324f;margin:0;padding:40px 18px}.b{max-width:560px;margin:0 auto;background:#fff;border:3px solid #16324f;border-radius:20px;box-shadow:0 5px 0 #16324f;padding:24px 26px}h1{margin:0 0 10px;font-size:26px}a{color:#16324f}</style></head>
<body><div class="b"><h1>${title}</h1>${body}<p><a href="/">Go to Lámha Suas</a></p></div></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), email = unb64(u.searchParams.get('e') || ''), t = u.searchParams.get('t') || '';
  if (!env.LS_KV || !email || !same(t, await newsToken(env, email))) return page('That link didn’t work', '<p>Please check you copied the whole link from the email, or email hello@lamhasuas.ie.</p>');
  const k = await newsKey(env, email);
  if (u.searchParams.get('off') === '1') {
    await env.LS_KV.delete('news:' + k); await env.LS_KV.delete('newsp:' + k);
    return page('You’re off the list', '<p>We won’t send you any more news emails. Your class code still works as before.</p>');
  }
  const done = await env.LS_KV.get('news:' + k, 'json');
  if (!done) {
    const p = await env.LS_KV.get('newsp:' + k, 'json');
    if (!p) return page('That link has run out', '<p>Please email hello@lamhasuas.ie if you’d like to hear our news.</p>');
    await env.LS_KV.put('news:' + k, JSON.stringify({ ...p, confirmed: today() }));
    await env.LS_KV.delete('newsp:' + k);
  }
  const off = (await newsLinks(env, u.origin, email)).off;
  return page('Thanks, you’re on the list', `<p>We’ll email you now and then with news, such as when the Teacher and Classroom plans open. You can stop at any time: <a href="${off}">take me off the list</a>.</p>`);
}
