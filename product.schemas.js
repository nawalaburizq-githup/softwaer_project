import { z } from 'zod';
import { optionalInt, optionalText } from './common.js';

export const MATERIAL_TYPES = ['PRINTED', 'ELECTRONIC'];
export const OFFER_TYPES = ['BORROW', 'EXCHANGE'];
export const CONDITIONS = ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR'];

export const productSchema = z.object({
  title: z.string().trim().min(1, 'العنوان مطلوب').max(200),
  description: z.string().trim().max(2000).nullish(),
  categoryId: z.number().int().positive(),                 // Books | Slides
  majorId: z.number().int().positive().nullish(),
  universityId: z.number().int().positive().nullish(),
  doctorName: z.string().trim().min(1, 'اسم الدكتور مطلوب').max(150),
  courseName: z.string().trim().max(150).nullish(),
  courseCode: z.string().trim().max(20).nullish(),
  isbn: z.string().trim().max(20).nullish(),               // optional
  author: z.string().trim().max(150).nullish(),
  coverImageUrl: z.string().trim().max(500).nullish(),
  materialType: z.enum(MATERIAL_TYPES),
  condition: z.enum(CONDITIONS).nullish(),                 // printed material only
  offerType: z.enum(OFFER_TYPES),
  maxBorrowDays: z.number().int().min(1).max(365).nullish(),
  wantedDescription: z.string().trim().max(1000).nullish(),
  status: z.enum(['AVAILABLE', 'HIDDEN']).nullish(),
}).superRefine((d, ctx) => {
  if (d.offerType === 'BORROW' && !d.maxBorrowDays)
    ctx.addIssue({ code: 'custom', path: ['maxBorrowDays'], message: 'مدة الاستعارة مطلوبة' });
  if (d.offerType === 'EXCHANGE' && !d.wantedDescription)
    ctx.addIssue({ code: 'custom', path: ['wantedDescription'], message: 'اكتب وصف الغرض المطلوب بالمقابل' });
});

export const productSearchQuery = z.object({
  q: optionalText,
  doctor: optionalText,
  categoryId: optionalInt,
  majorId: optionalInt,
  universityId: optionalInt,
  offerType: z.preprocess((v) => (v === '' ? undefined : v), z.enum(OFFER_TYPES).optional()),
  materialType: z.preprocess((v) => (v === '' ? undefined : v), z.enum(MATERIAL_TYPES).optional()),
  page: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().int().min(0).default(0)),
  size: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().int().min(1).max(50).default(12)),
});

export const hiddenSchema = z.object({ hidden: z.boolean() });
