
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { pool, tx } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, wrap, parse, camel } from '../utils.js';
import { logActivity } from '../services/activity.js';
import { validateBooks } from '../services/csv.js';

export const admin = Router();
admin.use(requireRole('ADMIN'));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

admin.get('/dashboard', wrap(async (_req, res) => {
  const one = async (sql) => Number((await pool.query(sql)).rows[0].count);
  const [users, productsTotal, productsAvailable, ordersCompleted, ordersPending, reportsPending] = await Promise.all([
    one('SELECT count(*) FROM users'),
    one('SELECT count(*) FROM products WHERE deleted_at IS NULL'),
    one("SELECT count(*) FROM products WHERE deleted_at IS NULL AND status='AVAILABLE'"),
    one("SELECT count(*) FROM orders WHERE status IN ('COMPLETED','RETURNED')"),
    one("SELECT count(*) FROM orders WHERE status='PENDING'"),
    one("SELECT count(*) FROM reports WHERE status='PENDING'"),
  ]);
  const rows = async (sql) => (await pool.query(sql)).rows.map((r) => ({ label: r.label, value: Number(r.value) }));
  res.json({
    users, productsTotal, productsAvailable, ordersCompleted, ordersPending, reportsPending,
    productsByCategory: await rows(`SELECT c.name AS label, count(p.id) AS value FROM categories c
      LEFT JOIN products p ON p.category_id=c.id AND p.deleted_at IS NULL WHERE c.name IN ('Books','Slides') GROUP BY c.name ORDER BY value DESC`),
    productsByOfferType: await rows('SELECT offer_type AS label, count(*) AS value FROM products WHERE deleted_at IS NULL GROUP BY offer_type ORDER BY value DESC'),
    topMajors: await rows(`SELECT m.name AS label, count(*) AS value FROM products p JOIN majors m ON m.id=p.major_id
      WHERE p.deleted_at IS NULL GROUP BY m.name ORDER BY value DESC LIMIT 5`),
  });
}));

admin.get('/users', wrap(async (_req, res) => {
  const { rows } = await pool.query('SELECT id, full_name, student_number, email, role, is_active, university_id, major_id, created_at FROM users ORDER BY id');
  res.json(camel(rows));
}));

admin.patch('/users/:id(\\d+)', wrap(async (req, res) => {
  const d = parse(z.object({ role: z.enum(['STUDENT', 'MODERATOR', 'ADMIN']).nullish(), active: z.boolean().nullish() }), req.body);
  const id = Number(req.params.id);
  if (id === req.user.id && (d.active === false || (d.role && d.role !== 'ADMIN'))) throw new HttpError(400, 'لا يمكنك تعطيل نفسك أو إنزال صلاحيتك');
  const { rows: [u] } = await pool.query(
    `UPDATE users SET role=COALESCE($1,role), is_active=COALESCE($2,is_active), updated_at=now() WHERE id=$3
     RETURNING id, full_name, email, role, is_active`, [d.role ?? null, d.active ?? null, id]);
  if (!u) throw new HttpError(404, 'المستخدم غير موجود');
  await logActivity(req.user.id, 'USER_UPDATED', 'user', id, { role: d.role, active: d.active });
  res.json(camel(u));
}));

function csvLines(file) {
  if (!file) throw new HttpError(400, 'الملف مطلوب');
  if (!file.originalname.toLowerCase().endsWith('.csv')) throw new HttpError(400, 'يجب أن يكون الملف بصيغة CSV');
  return file.buffer.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
}

async function validateFile(db, file, adminId) {
  const lines = csvLines(file);
  const { rows } = await db.query(
    `SELECT title,doctor_name,isbn FROM products WHERE owner_id=$1 AND deleted_at IS NULL
     AND category_id=(SELECT id FROM categories WHERE name='Books')`, [adminId]);
  try { return validateBooks(lines, rows); }
  catch (e) { throw new HttpError(400, e.message); }
}

admin.post('/import/books/preview', upload.single('file'), wrap(async (req, res) => {
  res.json(await validateFile(pool, req.file, req.user.id));
}));

admin.post('/import/books/confirm', upload.single('file'), wrap(async (req, res) => {
  const result = await tx(async db => {
    // Serialize concurrent uploads by the same owner, then re-check duplicates.
    await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [req.user.id]);
    const summary = await validateFile(db, req.file, req.user.id);
    const { rows: [cat] } = await db.query("SELECT id FROM categories WHERE name='Books'");
    if (!cat) throw new HttpError(409, 'تصنيف Books غير موجود');
    if (summary.validRows) {
      await db.query(
        `INSERT INTO products (owner_id,category_id,title,doctor_name,isbn,condition,offer_type,loan_period)
         SELECT $1,$2,b.title,b."doctorName",b.isbn,'GOOD','BORROW','AGREED'
         FROM jsonb_to_recordset($3::jsonb) AS b(title text,"doctorName" text,isbn text)`,
        [req.user.id, cat.id, JSON.stringify(summary.valid)]);
    }
    const { rows: [job] } = await db.query(
      `INSERT INTO import_jobs (admin_id,file_name,total_rows,success_rows,failed_rows,status)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,status`,
      [req.user.id, req.file.originalname.slice(0,255), summary.totalRows, summary.validRows, summary.failedRows,
       summary.validRows ? 'COMPLETED' : 'FAILED']);
    return { ...summary, jobId: job.id, status: job.status };
  });
  await logActivity(req.user.id, 'BULK_IMPORT', 'import_job', result.jobId, { success: result.validRows, failed: result.failedRows });
  res.json(result);
}));

/* ------------- moderation (MODERATOR + ADMIN) ------------- */
export const moderation = Router();
moderation.use(requireRole('MODERATOR', 'ADMIN'));

moderation.get('/reports', wrap(async (req, res) => {
  const status = String(req.query.status ?? 'PENDING').toUpperCase();
  const { rows } = await pool.query(
    `SELECT r.id, r.reason, r.details, r.status, r.created_at, r.product_id,
            p.title AS product_title, p.status AS product_status, u.full_name AS reporter
     FROM reports r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.reporter_id
     WHERE r.status=$1 ORDER BY r.created_at DESC`, [status]);
  res.json(camel(rows));
}));

moderation.patch('/reports/:id(\\d+)', wrap(async (req, res) => {
  const d = parse(z.object({ status: z.enum(['REVIEWED', 'DISMISSED', 'ACTION_TAKEN']), hideProduct: z.boolean().optional() }), req.body);
  const rep = await tx(async (db) => {
    const { rows: [r] } = await db.query(
      'UPDATE reports SET status=$1, reviewed_by=$2, reviewed_at=now() WHERE id=$3 RETURNING *', [d.status, req.user.id, req.params.id]);
    if (!r) throw new HttpError(404, 'البلاغ غير موجود');
    if (d.hideProduct) {
      const hidden = await db.query("UPDATE products SET status='HIDDEN', updated_at=now() WHERE id=$1 AND status='AVAILABLE' AND deleted_at IS NULL RETURNING id", [r.product_id]);
      if (!hidden.rows.length) throw new HttpError(409, 'الإعلان غير متاح للإخفاء');
      await db.query("UPDATE orders SET status='REJECTED',updated_at=now() WHERE product_id=$1 AND status='PENDING'", [r.product_id]);
    }
    return r;
  });
  await logActivity(req.user.id, 'REPORT_REVIEWED', 'report', rep.id, { status: d.status, hidden: !!d.hideProduct });
  res.json(camel(rep));
}));
