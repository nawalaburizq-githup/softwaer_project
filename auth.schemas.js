import { z } from 'zod';

// One place to change the university-number format.
export const UNIVERSITY_NUMBER = z.string().trim().regex(/^\d{6,12}$/, 'الرقم الجامعي أرقام فقط (من 6 إلى 12 خانة)');
const password = z.string().min(8, 'كلمة المرور 8 أحرف على الأقل').max(72, 'كلمة المرور طويلة جداً');
const email = z.string().trim().toLowerCase().email('بريد إلكتروني غير صالح').max(150);

export const registerStudentSchema = z.object({
  universityNumber: UNIVERSITY_NUMBER,
  fullName: z.string().trim().min(2).max(120),
  email,
  password,
  phone: z.string().trim().max(20).nullish(),
  universityId: z.number().int().positive().nullish(),
  majorId: z.number().int().positive().nullish(),
});

export const loginStudentSchema = z.object({ universityNumber: UNIVERSITY_NUMBER, password: z.string().min(1) });
export const loginStaffSchema = z.object({ email, password: z.string().min(1) });
