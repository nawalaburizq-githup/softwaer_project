
import './config/env.js';
import bcrypt from 'bcryptjs';
import { createApp } from './src/app.js';
import { pool, connectMongo } from './src/db.js';
import { transporter, mailConfigured } from './config/email.js';

async function seedAdmin() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password) return;
  const { rowCount } = await pool.query('SELECT 1 FROM users WHERE lower(email)=lower($1)', [email]);
  if (rowCount) return;
  await pool.query("INSERT INTO users (full_name,email,password_hash,role) VALUES ('System Admin',$1,$2,'ADMIN')",
    [email.toLowerCase(), await bcrypt.hash(password, 10)]);
}

const missing = ['POSTGRES_URL', 'MONGODB_URI', 'JWT_SECRET'].filter(k => !process.env[k]);
if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters');
}
if (missing.length) {
  console.warn('API unavailable. Configure backend/.env:', missing.join(', '));
} else {
  try {
    await pool.query('SELECT student_number FROM users LIMIT 0');
    await pool.query('SELECT doctor_name, material_format, loan_period, exchange_want, pickup_place FROM products LIMIT 0');
    await pool.query('SELECT exchange_offer_text FROM orders LIMIT 0');
  } catch (err) {
    if (!['42703', '42P01'].includes(err.code)) throw err;
    missing.push('database schema');
    console.warn('API unavailable. See docs/database/README.md for schema installation or migration 001.');
  }
  if (!missing.length) {
    await connectMongo();
    await seedAdmin();
  }
}

const port = Number(process.env.PORT || 4000);
createApp({ ready: !missing.length }).listen(port, () => console.log('UniMarket listening on port', port));
if (process.env.BREVO_API_KEY?.trim()) {
  if (mailConfigured) console.log('Email configured via Brevo HTTPS');
  else console.warn('Email disabled. Configure MAIL_FROM for Brevo.');
} else if (mailConfigured) {
  transporter.verify()
    .then(() => console.log('SMTP connected successfully'))
    .catch(error => console.warn('SMTP verification failed', error.code));
} else {
  console.warn('Email disabled. Configure EMAIL_USER and EMAIL_PASS.');
}
