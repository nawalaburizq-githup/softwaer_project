import './env.js';
import nodemailer from 'nodemailer';

const port = Number(process.env.EMAIL_PORT || 587);
const user = process.env.EMAIL_USER;
export const mailConfigured = Boolean(user && process.env.EMAIL_PASS);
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

export async function sendEmail(toEmail, toName, subject, text) {
  if (!mailConfigured) return false;
  try {
    await transporter.sendMail({
      from: { name: 'UniMarket', address: user },
      to: { name: toName || '', address: toEmail },
      subject, text,
    });
    return true;
  } catch (error) {
    // The order and in-app notification have already been saved.
    console.warn('Email delivery failed', error.code || 'SMTP error');
    return false;
  }
}