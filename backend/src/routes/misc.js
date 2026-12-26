
import { Router } from 'express';
import { z } from 'zod';
import { pool, tx } from '../db.js';
import { required } from '../middleware/auth.js';
import { HttpError, wrap, parse, camel } from '../utils.js';
import { logActivity } from '../services/activity.js';
import { listNotifications, unreadCount, markRead, markAllRead } from '../services/notify.js';
import { lookupIsbn } from '../services/openlibrary.js';

/* ---------------- favorites ---------------- */
export const favorites = Router();
favorites.use(required);

favorites.get('/', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.* FROM favorites f JOIN products p ON p.id = f.product_id
     WHERE f.user_id=$1 AND p.deleted_at IS NULL AND p.status <> 'HIDDEN' AND p.offer_type <> 'SALE' ORDER BY f.created_at DESC`, [req.user.id]);
  res.json(camel(rows));
}));

favorites.put('/:productId(\\d+)', wrap(async (req, res) => {
  const { rowCount } = await pool.query("SELECT 1 FROM products WHERE id=$1 AND deleted_at IS NULL AND status <> 'HIDDEN' AND offer_type <> 'SALE'", [req.params.productId]);
  if (!rowCount) throw new HttpError(404, 'الغرض غير موجود');
  await pool.query('INSERT INTO favorites (user_id, product_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user.id, req.params.productId]);
  res.status(204).end();
}));

favorites.delete('/:productId(\\d+)', wrap(async (req, res) => {
  await pool.query('DELETE FROM favorites WHERE user_id=$1 AND product_id=$2', [req.user.id, req.params.productId]);
  res.status(204).end();
}));

/* ---------------- reports (student side) ---------------- */
export const reports = Router();
reports.post('/', required, wrap(async (req, res) => {
  const d = parse(z.object({
    productId: z.number().int(),
    reason: z.enum(['SPAM', 'INAPPROPRIATE', 'FAKE', 'OTHER']),
    details: z.string().max(1000).nullish(),
  }), req.body);
  const { rowCount } = await pool.query('SELECT 1 FROM products WHERE id=$1', [d.productId]);
  if (!rowCount) throw new HttpError(404, 'الغرض غير موجود');
  try {
    const { rows: [rep] } = await pool.query(
      'INSERT INTO reports (reporter_id,product_id,reason,details) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.user.id, d.productId, d.reason, d.details ?? null]);
    await logActivity(req.user.id, 'REPORT_CREATED', 'report', rep.id, { productId: d.productId });
    res.status(201).json(camel(rep));
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'سبق أن أبلغت عن هذا الغرض');
    throw e;
  }
}));

/* ---------------- notifications (MongoDB) ---------------- */
export const notifications = Router();
notifications.use(required);
notifications.get('/', wrap(async (req, res) => {
  const page = Math.max(parseInt(req.query.page ?? '0', 10) || 0, 0);
  const size = Math.min(parseInt(req.query.size ?? '20', 10) || 20, 50);
  const list = await listNotifications(req.user.id, page, size);
  res.json(list.map(({ _id, ...n }) => ({ id: String(_id), ...n })));
}));
notifications.get('/unread-count', wrap(async (req, res) => res.json({ count: await unreadCount(req.user.id) })));
notifications.post('/read-all', wrap(async (req, res) => { await markAllRead(req.user.id); res.status(204).end(); }));
notifications.post('/:id/read', wrap(async (req, res) => { await markRead(req.user.id, req.params.id); res.status(204).end(); }));

/* ---------------- preferences ---------------- */
export const preferences = Router();
preferences.use(required);

async function readPrefs(db, userId) {
  const { rows: [p] } = await db.query('SELECT * FROM user_preferences WHERE user_id=$1', [userId]);
  const { rows: cats } = await db.query('SELECT category_id FROM user_notification_categories WHERE user_id=$1', [userId]);
  return {
    preferredMajorId: p?.preferred_major_id ?? null,
    preferredUniversityId: p?.preferred_university_id ?? null,
    preferredCity: p?.preferred_city ?? null,
    emailNotifications: p?.email_notifications ?? true,
    categoryIds: cats.map((c) => c.category_id),
  };
}

preferences.get('/', wrap(async (req, res) => res.json(await readPrefs(pool, req.user.id))));

preferences.put('/', wrap(async (req, res) => {
  const d = parse(z.object({
    preferredMajorId: z.number().int().nullish(),
    preferredUniversityId: z.number().int().nullish(),
    preferredCity: z.string().max(100).nullish(),
    emailNotifications: z.boolean().nullish(),
    categoryIds: z.array(z.number().int()).nullish(),
  }), req.body);
  const out = await tx(async (db) => {
    await db.query(
      `INSERT INTO user_preferences (user_id,preferred_major_id,preferred_university_id,preferred_city,email_notifications)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id) DO UPDATE SET preferred_major_id=EXCLUDED.preferred_major_id,
         preferred_university_id=EXCLUDED.preferred_university_id, preferred_city=EXCLUDED.preferred_city,
         email_notifications=EXCLUDED.email_notifications`,
      [req.user.id, d.preferredMajorId ?? null, d.preferredUniversityId ?? null, d.preferredCity ?? null, d.emailNotifications ?? true]);
    await db.query('DELETE FROM user_notification_categories WHERE user_id=$1', [req.user.id]);
    for (const c of new Set(d.categoryIds ?? [])) {
      await db.query('INSERT INTO user_notification_categories (user_id,category_id) VALUES ($1,$2)', [req.user.id, c]);
    }
    return readPrefs(db, req.user.id);
  });
  res.json(out);
}));

/* ---------------- external lookups ---------------- */
export const external = Router();
external.get('/books/:isbn', required, wrap(async (req, res) => res.json(await lookupIsbn(req.params.isbn))));
