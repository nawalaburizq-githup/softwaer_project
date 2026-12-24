import { Router } from 'express';
import { z } from 'zod';
import { ProductRepository } from '../repositories/products.js';
import { ProductService } from '../services/products.js';
import { pool, tx } from '../db.js';
import { required, isStaff } from '../middleware/auth.js';
import { HttpError, wrap, parse, camel } from '../utils.js';
import { logActivity } from '../services/activity.js';
import { notify } from '../services/notify.js';

const r = Router();

const productSchema = z.object({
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
const searchSchema = z.object({
  q: z.string().trim().max(200).optional(),
  categoryId: idFilter, majorId: idFilter, universityId: idFilter,
  materialFormat: z.enum(['PRINTED','DIGITAL']).optional(),
  offerType: z.enum(['BORROW','EXCHANGE']).optional(),
  sort: z.enum(['rel','new']).default('rel'),
  page: z.coerce.number().int().min(0).max(1000000).default(0),
  size: z.coerce.number().int().min(1).max(50).default(12),
});
const products = new ProductRepository(pool);
const withService = fn => tx(db => fn(new ProductService(new ProductRepository(db))));

r.get('/', wrap(async (req, res) => {
  const filters = parse(searchSchema, req.query);
  const { page, size } = filters;
  const { rows, total } = await products.search(filters, req.user?.id);
  res.json({ content: camel(rows), page, size, totalElements: total, totalPages: Math.ceil(total / size) });
}));

r.get('/mine', required, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM products WHERE owner_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC', [req.user.id]);
  res.json(camel(rows));
}));

r.get('/:id(\\d+)', wrap(async (req, res) => {
  const { rows: [p] } = await pool.query(
    `SELECT p.*, u.full_name AS owner_name FROM products p JOIN users u ON u.id = p.owner_id
     WHERE p.id=$1 AND p.deleted_at IS NULL`, [req.params.id]);
  if (!p || p.offer_type === 'SALE') throw new HttpError(404, 'الغرض غير موجود');
  const privileged = req.user && (isStaff(req.user) || req.user.id === p.owner_id);
  if (p.status === 'HIDDEN' && !privileged) throw new HttpError(404, 'الغرض غير موجود');
  pool.query('UPDATE products SET view_count = view_count + 1 WHERE id=$1', [p.id]).catch(() => {});
  res.json(camel(p));
}));

r.post('/', required, wrap(async (req, res) => {
  const d = parse(productSchema, req.body);
  const p = await withService(service => service.save(req.user, d));
  await logActivity(req.user.id, 'PRODUCT_CREATED', 'product', p.id, { title: p.title });
  // users who subscribed to this category get an in-app notification
  const { rows: subs } = await pool.query('SELECT user_id FROM user_notification_categories WHERE category_id=$1 AND user_id<>$2', [p.category_id, req.user.id]);
  await Promise.all(subs.map((s) => notify(s.user_id, 'NEW_PRODUCT', `تم نشر إعلان جديد: ${p.title}`, p.id).catch(() => {})));
  res.status(201).json(camel(p));
}));

r.put('/:id(\\d+)', required, wrap(async (req, res) => {
  const data = parse(productSchema, req.body);
  const p = await withService(service => service.save(req.user, data, req.params.id));
  await logActivity(req.user.id, 'PRODUCT_UPDATED', 'product', p.id);
  res.json(camel(p));
}));

r.delete('/:id(\\d+)', required, wrap(async (req, res) => {
  await withService(service => service.remove(req.user, req.params.id));
  await logActivity(req.user.id, 'PRODUCT_DELETED', 'product', Number(req.params.id));
  res.status(204).end();
}));

export default r;
