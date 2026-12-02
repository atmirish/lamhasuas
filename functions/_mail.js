// Emails through Resend. Optional: with no RESEND_API_KEY or MAIL_FROM nothing is sent,
// and every code is still shown on screen.
export async function sendMail(env, to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !to) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, reply_to: env.MAIL_REPLY || undefined }) });
    return r.ok;
  } catch (e) { return false; }
}

// 2026-12-31 → 31 December 2026
export const nice = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const addDays = (n, d = new Date()) => new Date((typeof d === 'string' ? new Date(d + 'T12:00:00Z') : d).getTime() + n * 86400000).toISOString().slice(0, 10);

const SIGN = '\n\nLámha Suas\nhello@lamhasuas.ie';

export const trialMail = (name, code, limit, expires, open, newsLink) => ({
  subject: 'Your Lámha Suas free trial code',
  text: `Hello ${name},\n\nThanks for trying Lámha Suas with your class.\n\nYour class code is: ${code}\n\n` +
    `It unlocks every game in every subject on up to ${limit} devices until ${nice(expires)}.\n\n` +
    `To use it, go to lamhasuas.ie/unlock on each computer, tablet or whiteboard and type the code in once.\n\n` +
    (open ? `If you'd like to keep every game after your trial, you can buy a Teacher or Classroom plan at lamhasuas.ie/schools.`
          : `Teacher, Classroom and School plans are coming soon. If you'd like more time with your class, just reply to this email.`) +
    (newsLink ? `\n\nYou asked us to send you news about Lámha Suas, such as when the paid plans open. Please confirm by opening this link:\n${newsLink}\n\nIf you didn't ask for this, ignore it and we won't send you anything else.` : '') + SIGN });

export const reminderMail = (name, code, expires, p) => ({
  subject: 'Your Lámha Suas free trial ends in a week',
  text: `Hello ${name},\n\nJust a reminder that your free trial of Lámha Suas ends on ${nice(expires)}.\n\n` +
    `Until then, your class code ${code} keeps every game open. After that, the free games stay open, and the rest lock again.\n\n` +
    (p.open
      ? `To keep every game for the rest of the school year:\n` +
        `- Teacher plan, €${p.tp}: up to ${p.tl} devices, such as your whiteboard and laptop\n` +
        `- Classroom plan, €${p.cp}: up to ${p.cl} devices, a full class set\n\n` +
        `Both run until 31 August. You can buy either at lamhasuas.ie/schools and your new code appears straight away.\n\n` +
        `If you have any questions, just reply to this email.`
      : `Teacher, Classroom and School plans are coming soon. If you'd like more time with your class, or want to hear when the plans are ready, just reply to this email.`) + SIGN });

export const purchaseMail = (name, planName, code, limit, expires, managerKey) => ({
  subject: `Your Lámha Suas ${planName} class code`,
  text: `Hello ${name || 'there'},\n\nThank you for buying a Lámha Suas ${planName}.\n\nYour class code is: ${code}\n\n` +
    `It unlocks every game in every subject on up to ${limit} devices until ${nice(expires)}.\n\n` +
    `To use it, go to lamhasuas.ie/unlock on each computer, tablet or whiteboard and type the code in once. ` +
    `Children never need to log in.\n\n` +
    (managerKey ? `Your manager key is: ${managerKey}\n\nKeep it safe. With your code and this key you can see your devices, ` +
      `lock them all or get a new code at lamhasuas.ie/school.\n\n` : '') +
    `Your card receipt comes separately from the payment company. If you have any questions, just reply to this email.` + SIGN });

export const newCodeMail = (name, school, code, oldCode, limit, expires) => ({
  subject: 'Your new Lámha Suas class code',
  text: `Hello ${name || 'there'},\n\nA new class code has just been made for ${school} on the Manage your school page.\n\n` +
    `Your new class code is: ${code}\n\n` +
    `Your old code, ${oldCode}, has stopped working, and every device that used it is now locked. ` +
    `To unlock a device again, go to lamhasuas.ie/unlock and type the new code in once. ` +
    `It works on up to ${limit} devices until ${nice(expires)}.\n\n` +
    `Your manager key has not changed.\n\n` +
    `If you didn't ask for a new code, please reply to this email straight away.` + SIGN });
