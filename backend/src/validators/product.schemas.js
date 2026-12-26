import { z } from 'zod';

export const productSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().nullish(),
  categoryId: z.number().int(),
  majorId: z.number().int().nullish(),
  universityId: z.number().int().nullish(),
  courseCode: z.string().max(20).nullish(),
  courseName: z.string().max(150).nullish(),
  isbn: z.string().max(32).transform(v => v.replace(/[\s-]/g, '').toUpperCase() || null)
    .pipe(z.string().regex(/^(?:\d{9}[\dX]|\d{13})$/).nullable()).nullish(),
  author: z.string().max(150).nullish(),
  coverImageUrl: z.string().max(500).nullish(),
  doctorName: z.string().trim().min(3).max(60),
  pickupPlace: z.string().trim().max(60).nullish(),
  materialFormat: z.enum(['PRINTED','DIGITAL']).nullish(),
  condition: z.enum(['NEW','LIKE_NEW','GOOD','FAIR']).nullish(),
  price: z.null().optional(),
  offerType: z.enum(['BORROW','EXCHANGE']),
  loanPeriod: z.enum(['WEEK','TWO_WEEKS','MONTH','SEMESTER','AGREED']).nullish(),
  exchangeWant: z.string().trim().min(3).max(100).nullish(),
}).refine(d => d.offerType === 'BORROW' ? d.loanPeriod && !d.exchangeWant : d.exchangeWant && !d.loanPeriod,
  { message: 'حدد مدة الاستعارة أو المطلوب للتبادل حسب نوع الإعلان', path: ['offerType'] });

const idFilter = z.coerce.number().int().positive().safe().optional();
export const searchSchema = z.object({
  availability: z.enum(['available', 'all', 'staff']).default('available'),
  doctor: z.string().trim().max(60).optional(),
  q: z.string().trim().max(200).optional(),
  categoryId: idFilter, majorId: idFilter, universityId: idFilter,
  materialFormat: z.enum(['PRINTED','DIGITAL']).optional(),
  offerType: z.enum(['BORROW','EXCHANGE']).optional(),
  sort: z.enum(['rel','new']).default('rel'),
  page: z.coerce.number().int().min(0).max(1000000).default(0),
  size: z.coerce.number().int().min(1).max(50).default(12),
});

export const hiddenSchema = z.object({ hidden: z.boolean() });
