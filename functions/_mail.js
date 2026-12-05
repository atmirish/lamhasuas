// Emails through Resend. Optional: with no RESEND_API_KEY or MAIL_FROM nothing is sent,
// and every code is still shown on screen. Each email has a plain-text part and a branded HTML part.
export async function sendMail(env, to, subject, text, html) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !to) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, html: html || undefined, reply_to: env.MAIL_REPLY || undefined }) });
    return r.ok;
  } catch (e) { return false; }
}
export const send = (env, to, m) => sendMail(env, to, m.subject, m.text, m.html);

// 2026-12-31 → 31 December 2026
export const nice = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const addDays = (n, d = new Date()) => new Date((typeof d === 'string' ? new Date(d + 'T12:00:00Z') : d).getTime() + n * 86400000).toISOString().slice(0, 10);

const SITE = 'https://lamhasuas.ie';
const SIGN = '\n\nLámha Suas\nhello@lamhasuas.ie';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const INK = '#16324f', SUN = '#ffc933', CREAM = '#fff8ea', FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";

// ---- branded HTML layout (tables and inline styles, so it looks right in Outlook and school email too) ----
// parts: list of {p} paragraph (HTML allowed, already escaped), {code, label}, {key, label}, {button: [text, href]}, {list: [...]}, {small}
function layout(origin, { preheader, heading, parts }) {
  const o = origin || SITE;
  const body = parts.map(x => {
    if (x.p) return `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${INK}">${x.p}</p>`;
    if (x.code || x.key) {
      const big = !!x.code;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px"><tr><td align="center" style="background:${big ? '#fff3c4' : '#eef3f8'};border:2px solid ${INK};border-radius:14px;padding:16px 12px">
<div style="font-size:13px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#4a5f74;margin-bottom:6px">${esc(x.label)}</div>
<div style="font-family:'Courier New',Courier,monospace;font-size:${big ? 34 : 24}px;font-weight:bold;letter-spacing:3px;color:${INK}">${esc(x.code || x.key)}</div></td></tr></table>`;
    }
    if (x.button) return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 22px"><tr><td style="background:${SUN};border:2px solid ${INK};border-radius:12px">
<a href="${esc(x.button[1])}" style="display:inline-block;padding:12px 22px;font-size:17px;font-weight:bold;color:${INK};text-decoration:none">${esc(x.button[0])}</a></td></tr></table>`;
    if (x.list) return `<ul style="margin:0 0 16px;padding-left:22px;font-size:16px;line-height:1.55;color:${INK}">${x.list.map(i => `<li style="margin:0 0 6px">${i}</li>`).join('')}</ul>`;
    if (x.small) return `<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#5b6b7b">${x.small}</p>`;
    return '';
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${CREAM}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader || '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT}">
<tr><td align="center" style="padding:4px 0 18px"><a href="${o}/" style="text-decoration:none"><img src="${o}/assets/email-logo.png" width="230" height="54" alt="Lámha Suas" style="display:block;border:0;width:230px;height:auto"></a></td></tr>
<tr><td style="background:#ffffff;border:2px solid ${INK};border-radius:20px;padding:28px 28px 14px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:${INK}">${esc(heading)}</h1>
${body}
<p style="margin:8px 0 14px;font-size:16px;line-height:1.55;color:${INK}">Lámha Suas</p>
</td></tr>
<tr><td align="center" style="padding:16px 8px 0;font-size:12px;line-height:1.5;color:#6b7a88">
An online resource for Irish primary schools. No ads, no pupil accounts.<br>
<a href="${o}/" style="color:#6b7a88">lamhasuas.ie</a> · <a href="mailto:hello@lamhasuas.ie" style="color:#6b7a88">hello@lamhasuas.ie</a>
</td></tr></table></td></tr></table></body></html>`;
}
const link = (o, path, label) => `<a href="${esc((o || SITE) + path)}" style="color:${INK};font-weight:bold">${esc(label)}</a>`;

// the teacher code: for the teacher only (classroom tools), never typed into pupils' devices
const TEACHER_TEXT = k => `Your teacher code is: ${k}\n\nThis one is just for you. It opens the classroom tools (name picker, timer, group maker and noise meter) at lamhasuas.ie/tools. Don't type it into pupils' tablets.\n\n`;
const TEACHER_PARTS = (k, origin) => k ? [{ key: k, label: 'Your teacher code (just for you)' },
  { p: `This one is just for you. It opens the classroom tools (name picker, timer, group maker and noise meter) at ${link(origin, '/tools/', 'lamhasuas.ie/tools')}. Don't type it into pupils' tablets.` }] : [];
export const trialMail = (name, code, limit, expires, open, newsLink, origin, teacherCode) => {
  const text = `Hello ${name},\n\nThanks for trying Lámha Suas with your class.\n\nYour class code is: ${code}\n\n` +
    `It unlocks every game in every subject on up to ${limit} devices until ${nice(expires)}.\n\n` +
    `To use it, go to lamhasuas.ie/unlock on each computer, tablet or whiteboard and type the code in once.\n\n` +
    (teacherCode ? TEACHER_TEXT(teacherCode) : '') +
    (open ? `If you'd like to keep every game after your trial, you can buy a Teacher or Classroom plan at lamhasuas.ie/schools.`
          : `Teacher, Classroom and School plans are coming soon. If you'd like more time with your class, just reply to this email.`) +
    (newsLink ? `\n\nYou asked us to send you news about Lámha Suas, such as when the paid plans open. Please confirm by opening this link:\n${newsLink}\n\nIf you didn't ask for this, ignore it and we won't send you anything else.` : '') + SIGN;
  const parts = [
    { p: `Hello ${esc(name)},` },
    { p: 'Thanks for trying Lámha Suas with your class. Here is your class code.' },
    { code, label: 'Your class code' },
    { p: `It unlocks every game in every subject on up to <b>${esc(limit)} devices</b> until <b>${esc(nice(expires))}</b>.` },
    { p: `On each computer, tablet or whiteboard, go to ${link(origin, '/unlock/', 'lamhasuas.ie/unlock')} and type the code in once. Children never need to log in.` },
    { button: ['Unlock a device', (origin || SITE) + '/unlock/'] },
    ...TEACHER_PARTS(teacherCode, origin),
    { p: open ? `If you'd like to keep every game after your trial, you can buy a Teacher or Classroom plan at ${link(origin, '/schools/', 'lamhasuas.ie/schools')}.`
              : `Teacher, Classroom and School plans are coming soon. If you'd like more time with your class, just reply to this email.` },
  ];
  if (newsLink) parts.push({ p: '<b>One more thing:</b> you asked us to send you news about Lámha Suas, such as when the paid plans open. Please confirm:' },
    { button: ['Yes, send me news', newsLink] },
    { small: "If you didn't ask for this, ignore it and we won't send you anything else." });
  return { subject: 'Your Lámha Suas free trial code', text, html: layout(origin, { preheader: `Your class code is ${code}`, heading: 'Your free trial is ready', parts }) };
};

export const reminderMail = (name, code, expires, p, origin) => {
  const text = `Hello ${name},\n\nJust a reminder that your free trial of Lámha Suas ends on ${nice(expires)}.\n\n` +
    `Until then, your class code ${code} keeps every game open. After that, the free games stay open, and the rest lock again.\n\n` +
    (p.open
      ? `To keep every game for the rest of the school year:\n` +
        `- Teacher plan, €${p.tp}: up to ${p.tl} devices, such as your whiteboard and laptop\n` +
        `- Classroom plan, €${p.cp}: up to ${p.cl} devices, a full class set\n\n` +
        `Both run until 31 August. You can buy either at lamhasuas.ie/schools and your new code appears straight away.\n\n` +
        `If you have any questions, just reply to this email.`
      : `Teacher, Classroom and School plans are coming soon. If you'd like more time with your class, or want to hear when the plans are ready, just reply to this email.`) + SIGN;
  const parts = [
    { p: `Hello ${esc(name)},` },
    { p: `Just a reminder that your free trial of Lámha Suas ends on <b>${esc(nice(expires))}</b>.` },
    { p: `Until then, your class code <b>${esc(code)}</b> keeps every game open. After that, the free games stay open, and the rest lock again.` },
  ];
  if (p.open) parts.push({ p: 'To keep every game for the rest of the school year:' },
    { list: [`<b>Teacher plan, €${esc(p.tp)}:</b> up to ${esc(p.tl)} devices, such as your whiteboard and laptop`, `<b>Classroom plan, €${esc(p.cp)}:</b> up to ${esc(p.cl)} devices, a full class set`] },
    { p: 'Both run until 31 August, and your new code appears straight away.' },
    { button: ['See the plans', (origin || SITE) + '/schools/#buy'] },
    { p: 'If you have any questions, just reply to this email.' });
  else parts.push({ p: "Teacher, Classroom and School plans are coming soon. If you'd like more time with your class, or want to hear when the plans are ready, just reply to this email." });
  return { subject: 'Your Lámha Suas free trial ends in a week', text, html: layout(origin, { preheader: `Your trial ends on ${nice(expires)}`, heading: 'Your free trial ends in a week', parts }) };
};

export const purchaseMail = (name, planName, code, limit, expires, managerKey, origin, teacherCode) => {
  const text = `Hello ${name || 'there'},\n\nThank you for buying a Lámha Suas ${planName}.\n\nYour class code is: ${code}\n\n` +
    `It unlocks every game in every subject on up to ${limit} devices until ${nice(expires)}.\n\n` +
    `To use it, go to lamhasuas.ie/unlock on each computer, tablet or whiteboard and type the code in once. ` +
    `Children never need to log in.\n\n` +
    (teacherCode ? TEACHER_TEXT(teacherCode) : '') +
    (managerKey ? `Your manager key is: ${managerKey}\n\nKeep it safe. With your code and this key you can see your devices, ` +
      `lock them all or get a new code at lamhasuas.ie/school.\n\n` : '') +
    `Your card receipt comes separately from the payment company. If you have any questions, just reply to this email.` + SIGN;
  const parts = [
    { p: `Hello ${esc(name || 'there')},` },
    { p: `Thank you for buying a Lámha Suas ${esc(planName)}. Here is your class code.` },
    { code, label: 'Your class code' },
    { p: `It unlocks every game in every subject on up to <b>${esc(limit)} devices</b> until <b>${esc(nice(expires))}</b>.` },
    { p: `On each computer, tablet or whiteboard, go to ${link(origin, '/unlock/', 'lamhasuas.ie/unlock')} and type the code in once. Children never need to log in.` },
    { button: ['Unlock a device', (origin || SITE) + '/unlock/'] },
  ];
  parts.push(...TEACHER_PARTS(teacherCode, origin));
  if (managerKey) parts.push({ key: managerKey, label: 'Your manager key' },
    { p: `Keep it safe. With your code and this key you can see your devices, lock them all or get a new code at ${link(origin, '/school/', 'lamhasuas.ie/school')}.` });
  parts.push({ small: 'Your card receipt comes separately from the payment company. If you have any questions, just reply to this email.' });
  return { subject: `Your Lámha Suas ${planName} class code`, text, html: layout(origin, { preheader: `Your class code is ${code}`, heading: `Your ${planName} is ready`, parts }) };
};

export const newCodeMail = (name, school, code, oldCode, limit, expires, origin) => {
  const text = `Hello ${name || 'there'},\n\nA new class code has just been made for ${school} on the Manage your school page.\n\n` +
    `Your new class code is: ${code}\n\n` +
    `Your old code, ${oldCode}, has stopped working, and every device that used it is now locked. ` +
    `To unlock a device again, go to lamhasuas.ie/unlock and type the new code in once. ` +
    `It works on up to ${limit} devices until ${nice(expires)}.\n\n` +
    `Your manager key has not changed.\n\n` +
    `If you didn't ask for a new code, please reply to this email straight away.` + SIGN;
  const parts = [
    { p: `Hello ${esc(name || 'there')},` },
    { p: `A new class code has just been made for <b>${esc(school)}</b> on the Manage your school page.` },
    { code, label: 'Your new class code' },
    { p: `Your old code, <b>${esc(oldCode)}</b>, has stopped working, and every device that used it is now locked. To unlock a device again, go to ${link(origin, '/unlock/', 'lamhasuas.ie/unlock')} and type the new code in once. It works on up to ${esc(limit)} devices until ${esc(nice(expires))}.` },
    { button: ['Unlock a device', (origin || SITE) + '/unlock/'] },
    { p: 'Your manager key has not changed.' },
    { small: "If you didn't ask for a new code, please reply to this email straight away." },
  ];
  return { subject: 'Your new Lámha Suas class code', text, html: layout(origin, { preheader: `Your new class code is ${code}`, heading: 'Your new class code', parts }) };
};
