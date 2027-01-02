import { internationalPhone } from '../whatsapp.js';
import { z } from 'zod';

export const phoneSchema = z.object({ phone: internationalPhone.nullable() }).strict();
const studentNumber = z.string().trim().regex(/^\d{6,10}$/, 'الرقم الجامعي من 6 إلى 10 أرقام');
export const registerSchema = z.object({
  studentNumber,
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(150).toLowerCase(),
  password: z.string().min(8, 'كلمة المرور 8 أحرف على الأقل').refine(v => Buffer.byteLength(v) <= 72, 'كلمة المرور طويلة جداً'),
  phone: internationalPhone.nullish(),
  whatsappPhone: internationalPhone.nullish(),
  universityId: z.number().int().nullish(),
  majorId: z.number().int().nullish(),
});
export const loginSchema = z.object({
  studentNumber: studentNumber.optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(1).max(256),
}).refine(d => Boolean(d.email) !== Boolean(d.studentNumber), 'استخدم الرقم الجامعي أو البريد');
