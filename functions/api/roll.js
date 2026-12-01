import { SCHOOLS } from '../_schools.js';
import { json } from '../_auth.js';

// GET ?roll=12345A → {ok, name, county}: lets the trial form show which school a roll number belongs to.
// Only the public name and county are sent, never the school's email.
export async function onRequestGet({ request }) {
  const roll = String(new URL(request.url).searchParams.get('roll') || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  const s = /^\d{5}[A-Z]$/.test(roll) ? SCHOOLS[roll] : null;
  if (!s) return json({ ok: false });
  return json({ ok: true, roll, name: s[0], county: s[1] });
}
