
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../db.js';
import { signToken, required } from '../middleware/auth.js';
import { HttpError, wrap, parse } from '../utils.js';

const r = Router();

const studentNumber = z.string().trim().regex(/^\d{6,10}$/, 'الرقم الجامعي من 6 إلى 10 أرقام');
const registerSchema = z.object({
  studentNumber,
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(150),
  password: z.string().min(8, 'كلمة المرور 8 أحرف على الأقل').refine(v => Buffer.byteLength(v) <= 72, 'كلمة المرور طويلة جداً'),
  phone: z.string().max(20).nullish(),
  universityId: z.number().int().nullish(),
  majorId: z.number().int().nullish(),
});
const loginSchema = z.object({
  studentNumber: studentNumber.optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(1).max(256),
}).refine(d => Boolean(d.email) !== Boolean(d.studentNumber), 'استخدم الرقم الجامعي أو البريد');

const view = (u) => ({ id: u.id, studentNumber: u.student_number, fullName: u.full_name, email: u.email, role: u.role, universityId: u.university_id, majorId: u.major_id });

r.post('/register', wrap(async (req, res) => {
  const d = parse(registerSchema, req.body);
  const email = d.email.trim().toLowerCase();
  const hash = await bcrypt.hash(d.password, 10);
  try {
    // role is fixed to STUDENT: self-registration can never create staff
    const { rows: [u] } = await pool.query(
      `INSERT INTO users (full_name,email,password_hash,phone,university_id,major_id,student_number,role)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'STUDENT') RETURNING *`,
      [d.fullName.trim(), email, hash, d.phone ?? null, d.universityId ?? null, d.majorId ?? null, d.studentNumber]);
    res.status(201).json({ token: signToken(u), user: view(u) });
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'البريد الإلكتروني أو الرقم الجامعي مسجل مسبقاً');
    throw e;
  }
}));

r.post('/login', wrap(async (req, res) => {
  const d = parse(loginSchema, req.body);
  const { rows: [u] } = d.studentNumber
    ? await pool.query("SELECT * FROM users WHERE student_number=$1 AND role='STUDENT'", [d.studentNumber])
    : await pool.query("SELECT * FROM users WHERE lower(email)=lower($1) AND (role IN ('ADMIN','MODERATOR') OR student_number IS NULL)", [d.email]);
  if (!u || !(await bcrypt.compare(d.password, u.password_hash))) throw new HttpError(401, 'بيانات الدخول غير صحيحة');
  if (!u.is_active) throw new HttpError(403, 'الحساب معطّل');
  res.json({ token: signToken(u), user: view(u) });
}));

export const meRouter = Router();
meRouter.get('/', required, wrap(async (req, res) => {
  const { rows: [u] } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
  if (!u) throw new HttpError(404, 'المستخدم غير موجود');
  res.json(view(u));
}));

export default r;
