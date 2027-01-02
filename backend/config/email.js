import './env.js';
import nodemailer from 'nodemailer';

const port = Number(process.env.EMAIL_PORT || 587);
const user = process.env.EMAIL_USER;
export const sender = env => env.MAIL_FROM?.trim() || env.EMAIL_USER?.trim();
export const mailReady = env => Boolean(env.BREVO_API_KEY?.trim()
  ? sender(env) : env.EMAIL_USER && env.EMAIL_PASS);
export const mailConfigured = mailReady(process.env);
export const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port,
  secure: port === 465,
  requireTLS: port !== 465,
  auth: { user, pass: process.env.EMAIL_PASS },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

export async function sendEmail(toEmail, toName, subject, text, env = process.env) {
  if (!mailReady(env)) return false;
  const key = env.BREVO_API_KEY?.trim();
  try {
    if (key) {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'UniMarket', email: sender(env) },
          to: [{ email: toEmail }], subject, textContent: text,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) console.warn('Brevo delivery failed', res.status);
      return res.ok;
    }
    await transporter.sendMail({
      from: { name: 'UniMarket', address: user },
      to: { name: toName || '', address: toEmail },
      subject, text,
    });
    return true;
  } catch (error) {
    // The order and in-app notification have already been saved.
    console.warn('Email delivery failed', error.code || error.name);
    return false;
  }
}