import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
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
  isbn: z.string().max(20).nullish(),
  author: z.string().max(150).nullish(),
  coverImageUrl: z.string().max(500).nullish(),
  price: z.number().min(0).nullish(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR']),
  offerType: z.enum(['SALE', 'BORROW', 'EXCHANGE']),
  status: z.enum(['AVAILABLE', 'HIDDEN']).nullish(),
}).refine((d) => d.offerType !== 'SALE' || d.price != null, { message: 'السعر مطلوب عند البيع', path: ['price'] });

const cleanIsbn = (s) => (s && s.trim() ? s.replace(/[\s-]/g, '') : null);

// Same filters for the page query and the count query ($1..$6)
const FILTER = `
  p.deleted_at IS NULL AND p.status = 'AVAILABLE'
  AND ($2::bigint IS NULL OR p.category_id = $2::bigint)
  AND ($3::text IS NULL OR p.offer_type = $3::text)
  AND ($4::bigint IS NULL OR p.major_id = $4::bigint)
  AND ($5::bigint IS NULL OR p.university_id = $5::bigint)
  AND ($6::numeric IS NULL OR p.price <= $6::numeric)
  AND ($1::text IS NULL
       OR p.title ILIKE '%' || $1::text || '%'
       OR p.course_name ILIKE '%' || $1::text || '%'
       OR p.author ILIKE '%' || $1::text || '%'
       OR p.isbn = $1::text
       OR similarity(p.title, $1::text) > 0.3)`;

/* Ranking: ISBN match (5) + title similarity (x4) + title contains (2) + course similarity
   + preferred major (1.5) + preferred university (1); ties -> newest first. */
const SCORE = `(
  CASE WHEN $1::text IS NULL THEN 0 ELSE
    (CASE WHEN p.isbn = $1::text THEN 5 ELSE 0 END)
    + similarity(p.title, $1::text) * 4
    + (CASE WHEN p.title ILIKE '%' || $1::text || '%' THEN 2 ELSE 0 END)
    + similarity(COALESCE(p.course_name,''), $1::text)
  END
  + (CASE WHEN $7::bigint IS NOT NULL AND p.major_id = $7::bigint THEN 1.5 ELSE 0 END)
  + (CASE WHEN $8::bigint IS NOT NULL AND p.university_id = $8::bigint THEN 1 ELSE 0 END))`;

const num = (v) => (v === undefined || v === '' ? null : Number(v));

r.get('/', wrap(async (req, res) => {
  const q = (req.query.q ?? '').toString().trim() || null;
  const offerType = (req.query.offerType ?? '').toString().trim().toUpperCase() || null;
  const page = Math.max(parseInt(req.query.page ?? '0', 10) || 0, 0);
  const size = Math.min(Math.max(parseInt(req.query.size ?? '12', 10) || 12, 1), 50);
  const filters = [q, num(req.query.categoryId), offerType, num(req.query.majorId), num(req.query.universityId), num(req.query.maxPrice)];

  let prefMajor = null, prefUni = null;
  if (req.user) {
    const { rows: [p] } = await pool.query('SELECT preferred_major_id, preferred_university_id FROM user_preferences WHERE user_id=$1', [req.user.id]);
    if (p) { prefMajor = p.preferred_major_id; prefUni = p.preferred_university_id; }
  }
  const [{ rows }, { rows: [{ count }] }] = await Promise.all([
    pool.query(`SELECT p.* FROM products p WHERE ${FILTER} ORDER BY ${SCORE} DESC, p.created_at DESC LIMIT $9 OFFSET $10`,
      [...filters, prefMajor, prefUni, size, page * size]),
    pool.query(`SELECT count(*) FROM products p WHERE ${FILTER}`, filters),
  ]);
  const total = Number(count);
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
  if (!p) throw new HttpError(404, 'الغرض غير موجود');
  const privileged = req.user && (isStaff(req.user) || req.user.id === p.owner_id);
  if (p.status === 'HIDDEN' && !privileged) throw new HttpError(404, 'الغرض غير موجود');
  pool.query('UPDATE products SET view_count = view_count + 1 WHERE id=$1', [p.id]).catch(() => {});
  res.json(camel(p));
}));

r.post('/', required, wrap(async (req, res) => {
  const d = parse(productSchema, req.body);
  const { rows: [p] } = await pool.query(
    `INSERT INTO products (owner_id,category_id,major_id,university_id,title,description,course_code,course_name,isbn,author,cover_image_url,price,condition,offer_type)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [req.user.id, d.categoryId, d.majorId ?? null, d.universityId ?? null, d.title, d.description ?? null, d.courseCode ?? null,
     d.courseName ?? null, cleanIsbn(d.isbn), d.author ?? null, d.coverImageUrl ?? null, d.price ?? null, d.condition, d.offerType]);
  await logActivity(req.user.id, 'PRODUCT_CREATED', 'product', p.id, { title: p.title });
  // users who subscribed to this category get an in-app notification
  const { rows: subs } = await pool.query('SELECT user_id FROM user_notification_categories WHERE category_id=$1 AND user_id<>$2', [p.category_id, req.user.id]);
  await Promise.all(subs.map((s) => notify(s.user_id, 'NEW_PRODUCT', `تم نشر إعلان جديد: ${p.title}`, p.id).catch(() => {})));
  res.status(201).json(camel(p));
}));

async function ownedProduct(id, user) {
  const { rows: [p] } = await pool.query('SELECT * FROM products WHERE id=$1 AND deleted_at IS NULL', [id]);
  if (!p) throw new HttpError(404, 'الغرض غير موجود');
  if (!isStaff(user) && p.owner_id !== user.id) throw new HttpError(403, 'ليس لديك صلاحية على هذا الغرض');
  return p;
}

r.put('/:id(\\d+)', required, wrap(async (req, res) => {
  const old = await ownedProduct(req.params.id, req.user);
  const d = parse(productSchema, req.body);
  const toggle = ['AVAILABLE', 'HIDDEN'];
  const status = d.status && toggle.includes(old.status) && toggle.includes(d.status) ? d.status : old.status;
  const { rows: [p] } = await pool.query(
    `UPDATE products SET category_id=$1,major_id=$2,university_id=$3,title=$4,description=$5,course_code=$6,course_name=$7,
       isbn=$8,author=$9,cover_image_url=$10,price=$11,condition=$12,offer_type=$13,status=$14,updated_at=now()
     WHERE id=$15 RETURNING *`,
    [d.categoryId, d.majorId ?? null, d.universityId ?? null, d.title, d.description ?? null, d.courseCode ?? null, d.courseName ?? null,
     cleanIsbn(d.isbn), d.author ?? null, d.coverImageUrl ?? null, d.price ?? null, d.condition, d.offerType, status, old.id]);
  await logActivity(req.user.id, 'PRODUCT_UPDATED', 'product', p.id);
  res.json(camel(p));
}));

r.delete('/:id(\\d+)', required, wrap(async (req, res) => {
  const p = await ownedProduct(req.params.id, req.user);
  const { rowCount } = await pool.query("SELECT 1 FROM orders WHERE product_id=$1 AND status='ACCEPTED'", [p.id]);
  if (rowCount) throw new HttpError(409, 'لا يمكن حذف غرض لديه طلب مقبول قيد التنفيذ');
  await pool.query("UPDATE products SET deleted_at=now(), status='HIDDEN' WHERE id=$1", [p.id]);   // soft delete
  await logActivity(req.user.id, 'PRODUCT_DELETED', 'product', p.id);
  res.status(204).end();
}));

export default r;
