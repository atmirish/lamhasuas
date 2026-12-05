import { checkToken, checkTeacher, cookie } from './_auth.js';
import { KID } from './_kid.js';
import { remindIfDue } from './_remind.js';

// Whole pages that need a class code. None now: each app has free games, and Play on
// the others is gated in the page (assets/plan.js) using /api/status.
const LOCKED = [];

export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  // once a day, the first API call sends any "trial ends in a week" emails (after the reply, so nobody waits)
  if (url.pathname.startsWith('/api/')) ctx.waitUntil(remindIfDue(ctx.env, url.origin).catch(() => {}));
  // teacher-only pages: need the teacher code (not the class code that goes into pupils' devices)
  if (/^\/tools(\/|$)/.test(url.pathname)) {
    if (await checkTeacher(ctx.env, cookie(ctx.request, 'ls_teacher'))) {
      const res = await ctx.next();
      const out = new Response(res.body, res);
      out.headers.set('cache-control', 'private, no-store');
      return out;
    }
    return new Response(teacherPage(), { status: 200, headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex',
      'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'" } });
  }
  const hit = LOCKED.find(l => l.re.test(url.pathname));
  if (!hit) return ctx.next();
  if (await checkToken(ctx.env, cookie(ctx.request, 'ls_access'))) {
    const res = await ctx.next();
    const out = new Response(res.body, res);
    out.headers.set('cache-control', 'private, no-store');
    return out;
  }
  return new Response(page(hit), { status: 200, headers: {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex',
    'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'" } });
}

function page({ back, subject }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Class code needed · Lámha Suas</title>
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png"><link rel="stylesheet" href="/assets/site.css">
<style>
body{margin:0;background:#e3f1ec;color:#16324f;font-family:var(--body,system-ui)}
.wrap{max-width:560px;margin:0 auto;padding:28px 18px 60px}
.brand{display:inline-flex;align-items:center;gap:10px;font-family:var(--display);font-size:24px;color:#16324f;text-decoration:none}
.card{background:#fff;border:3px solid #16324f;border-radius:22px;box-shadow:0 6px 0 #16324f;padding:26px 24px 24px;margin-top:26px;text-align:center}
.card .kid{width:120px;height:auto;display:block;margin:0 auto 6px}
h1{font-family:var(--display);font-weight:400;font-size:32px;line-height:1.1;margin:4px 0 10px}
p{font-size:17px;line-height:1.45;margin:0 0 14px}
form{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:18px 0 6px}
input{font:700 22px/1 var(--body,system-ui);letter-spacing:.08em;text-transform:uppercase;text-align:center;width:200px;padding:12px 10px;border:3px solid #16324f;border-radius:14px}
input:focus{outline:4px solid #f6c445;outline-offset:2px}
button{font:700 19px/1 var(--body,system-ui);background:#f6c445;color:#16324f;border:3px solid #16324f;border-radius:14px;box-shadow:0 4px 0 #16324f;padding:12px 22px;cursor:pointer}
button:focus-visible{outline:4px solid #16324f;outline-offset:3px}
button[disabled]{opacity:.6;cursor:wait}
.msg{min-height:24px;font-weight:700;margin:6px 0 0}.msg.no{color:#b3261e}.msg.ok{color:#1e7b34}
.links{margin-top:22px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.links a{color:#16324f;font-weight:700;background:#fff;border:3px solid #16324f;border-radius:999px;padding:8px 14px;text-decoration:none}
.small{font-size:14px;opacity:.8;margin-top:18px}
</style></head><body><div class="wrap">
<a class="brand" href="/"><img src="/icons/favicon-32.png" width="32" height="32" alt="">Lámha Suas</a>
<main class="card">
${KID}
<h1>This game needs a class code</h1>
<p>Ask your teacher to type in your school's class code. They only need to do it once on this computer or tablet.</p>
<form id="f" autocomplete="off"><label for="c" class="vh" style="position:absolute;left:-9999px">Class code</label>
<input id="c" name="code" placeholder="ABCD-1234" maxlength="12" inputmode="text" autocapitalize="characters" spellcheck="false" required>
<button id="b" type="submit">Unlock</button></form>
<p class="msg" id="m" role="status" aria-live="polite"></p>
<div class="links"><a href="${back}">← Back to ${subject}</a><a href="/maths/">➗ Maths (free)</a><a href="/gaeilge/">☘️ Gaeilge (free)</a></div>
<p class="small">Teachers: class codes come with a school plan. <a href="/teachers/">Find out more</a>.</p>
</main></div>
<script>
var f=document.getElementById('f'),c=document.getElementById('c'),b=document.getElementById('b'),m=document.getElementById('m');
f.addEventListener('submit',function(e){e.preventDefault();b.disabled=true;m.className='msg';m.textContent='Checking…';
fetch('/api/unlock',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:c.value})})
.then(function(r){return r.json()}).then(function(j){if(j.ok){m.className='msg ok';m.textContent='Unlocked! Loading the game…';location.reload();}
else{m.className='msg no';m.textContent="That code didn't work. Check it and try again.";b.disabled=false;c.select();}})
.catch(function(){m.className='msg no';m.textContent='Something went wrong. Check the internet connection and try again.';b.disabled=false;});});
</script></body></html>`;
}

function teacherPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Teachers only · Lámha Suas</title>
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png"><link rel="stylesheet" href="/assets/site.css">
<style>
body{margin:0;background:#e3f1ec;color:#16324f;font-family:var(--body,system-ui)}
.wrap{max-width:600px;margin:0 auto;padding:28px 18px 60px}
.brand{display:inline-flex;align-items:center;gap:10px;font-family:var(--display);font-size:24px;color:#16324f;text-decoration:none}
.card{background:#fff;border:3px solid #16324f;border-radius:22px;box-shadow:0 6px 0 #16324f;padding:26px 24px 24px;margin-top:26px;text-align:center}
.ic{font-size:64px;line-height:1;margin-bottom:6px}
h1{font-family:var(--display);font-weight:400;font-size:32px;line-height:1.1;margin:4px 0 10px}
p{font-size:17px;line-height:1.45;margin:0 0 14px}
form{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:18px 0 6px}
input{font:700 22px/1 var(--body,system-ui);letter-spacing:.08em;text-transform:uppercase;text-align:center;width:220px;padding:12px 10px;border:3px solid #16324f;border-radius:14px}
input:focus{outline:4px solid #f6c445;outline-offset:2px}
button{font:700 19px/1 var(--body,system-ui);background:#f6c445;color:#16324f;border:3px solid #16324f;border-radius:14px;box-shadow:0 4px 0 #16324f;padding:12px 22px;cursor:pointer}
button:focus-visible{outline:4px solid #16324f;outline-offset:3px}
button[disabled]{opacity:.6;cursor:wait}
.msg{min-height:24px;font-weight:700;margin:6px 0 0}.msg.no{color:#b3261e}.msg.ok{color:#1e7b34}
.small{font-size:15px;color:#4a6380;margin-top:18px;text-align:left}
.small a{color:#16324f;font-weight:700}
ul.small{padding-left:20px;line-height:1.5}
</style></head><body><div class="wrap">
<a class="brand" href="/"><img src="/icons/favicon-32.png" width="32" height="32" alt="">Lámha Suas</a>
<main class="card">
<div class="ic" aria-hidden="true">🧰</div>
<h1>Classroom tools are for teachers</h1>
<p>Type your <b>teacher code</b> to open the name picker, timer, group maker and noise meter on this computer. You only need to do it once.</p>
<form id="f" autocomplete="off"><label for="c" style="position:absolute;left:-9999px">Teacher code</label>
<input id="c" name="key" placeholder="TCH-XXXXXX" maxlength="14" autocapitalize="characters" spellcheck="false" required>
<button id="b" type="submit">Open the tools</button></form>
<p class="msg" id="m" role="status" aria-live="polite"></p>
<ul class="small">
<li>Your teacher code is in the email with your class code, and starts with <b>TCH</b>.</li>
<li>It's different from your class code. Keep it to yourself: don't type it into pupils' tablets.</li>
<li>No code yet? Teachers can get one with a <a href="/schools/#trial">free 30-day trial</a>.</li>
</ul>
</main></div>
<script>
var f=document.getElementById('f'),c=document.getElementById('c'),b=document.getElementById('b'),m=document.getElementById('m');
f.addEventListener('submit',function(e){e.preventDefault();b.disabled=true;m.className='msg';m.textContent='Checking…';
fetch('/api/teacher',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:c.value})})
.then(function(r){return r.json()}).then(function(j){if(j.ok){m.className='msg ok';m.textContent='Opening the tools…';location.reload();}
else{m.className='msg no';m.textContent=j.reason==='expired'?'That code has ended. Email hello@lamhasuas.ie if you need more time.':j.reason==='off'?'That code is switched off. Email hello@lamhasuas.ie.':"That teacher code didn't work. Check it and try again. (It starts with TCH, not your class code.)";b.disabled=false;c.select();}})
.catch(function(){m.className='msg no';m.textContent='Something went wrong. Check the internet connection and try again.';b.disabled=false;});});
</script></body></html>`;
}
