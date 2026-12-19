import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { createApp } from './app.js';
import { pool, connectMongo } from './db.js';

async function seedAdmin() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password) return;
  const { rowCount } = await pool.query('SELECT 1 FROM users WHERE lower(email)=lower($1)', [email]);
  if (rowCount) return;
  await pool.query("INSERT INTO users (full_name,email,password_hash,role) VALUES ('System Admin',$1,$2,'ADMIN')",
    [email.toLowerCase(), await bcrypt.hash(password, 10)]);
  console.log('Seeded admin account', email);
}

const required = ['POSTGRES_URL', 'MONGODB_URI', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) { console.error('Missing environment variables:', missing.join(', ')); process.exit(1); }

await pool.query('SELECT 1');          // fail fast if Neon is unreachable
await connectMongo();                  // fail fast if Atlas is unreachable
await seedAdmin();
const port = process.env.PORT || 4000;
createApp().listen(port, () => console.log(`UniMarket API listening on :${port}`));
