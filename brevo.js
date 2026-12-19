const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** External service #1: Brevo transactional e-mail. */
export async function sendEmail(toEmail, toName, subject, text) {
  const key = process.env.BREVO_API_KEY, from = process.env.BREVO_SENDER_EMAIL;
  if (!key || !from) { console.log('Brevo not configured; skipping e-mail to', toEmail); return false; }
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'UniMarket', email: from },
        to: [{ email: toEmail, name: toName || toEmail }],
        subject,
        htmlContent: `<div dir="rtl" style="font-family:Arial"><p>${esc(text)}</p></div>`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.warn('Brevo responded', r.status);
    return r.ok;
  } catch (e) { console.warn('Brevo failed:', e.message); return false; }
}
