import { Router } from 'express';
import { z } from 'zod';
import { pool, tx } from '../db.js';
import { required } from '../middleware/auth.js';
import { HttpError, wrap, parse, camel } from '../utils.js';
import { logActivity } from '../services/activity.js';
import { notify, notifyAndEmail } from '../services/notify.js';

const r = Router();
r.use(required);

const orderSchema = z.object({
  productId: z.number().int(),
  orderType: z.enum(['SALE', 'BORROW', 'EXCHANGE']),
  offeredProductId: z.number().int().nullish(),
  borrowStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  borrowEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  note: z.string().max(1000).nullish(),
});

const LIST_SQL = `SELECT o.*, p.title AS product_title, p.owner_id, u.full_name AS requester_name
  FROM orders o JOIN products p ON p.id = o.product_id JOIN users u ON u.id = o.requester_id`;

const typeLabel = { SALE: 'شراء', BORROW: 'استعارة', EXCHANGE: 'تبادل' };
const statusLabel = { ACCEPTED: 'مقبول', REJECTED: 'مرفوض', CANCELLED: 'ملغي', COMPLETED: 'تم التسليم', RETURNED: 'تم الإرجاع' };

r.post('/', wrap(async (req, res) => {
  const d = parse(orderSchema, req.body);
  const { rows: [p] } = await pool.query('SELECT * FROM products WHERE id=$1 AND deleted_at IS NULL', [d.productId]);
  if (!p) throw new HttpError(404, 'الغرض غير موجود');
  if (p.owner_id === req.user.id) throw new HttpError(400, 'لا يمكنك طلب غرضك الخاص');
  if (p.status !== 'AVAILABLE') throw new HttpError(409, 'الغرض غير متاح حالياً');
  if (p.offer_type !== d.orderType) throw new HttpError(400, `نوع الطلب لا يطابق نوع العرض (${p.offer_type})`);

  let offered = null;
  if (d.orderType === 'EXCHANGE') {
    if (!d.offeredProductId) throw new HttpError(400, 'اختر الغرض الذي تعرضه للتبادل');
    const { rows: [o] } = await pool.query(
      "SELECT id FROM products WHERE id=$1 AND owner_id=$2 AND status='AVAILABLE' AND deleted_at IS NULL", [d.offeredProductId, req.user.id]);
    if (!o) throw new HttpError(400, 'الغرض المعروض غير صالح للتبادل');
    offered = o.id;
  }
  let start = null, end = null;
  if (d.orderType === 'BORROW') {
    start = d.borrowStart ?? null; end = d.borrowEnd ?? null;
    if (start && end && end < start) throw new HttpError(400, 'تاريخ نهاية الاستعارة قبل تاريخ البداية');
  }
  let order;
  try {
    // the unique partial index blocks a 2nd PENDING order by the same user on the same product
    ({ rows: [order] } = await pool.query(
      `INSERT INTO orders (product_id,requester_id,order_type,offered_product_id,borrow_start,borrow_end,note)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [p.id, req.user.id, d.orderType, offered, start, end, d.note ?? null]));
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'لديك طلب معلّق لهذا الغرض بالفعل');
    throw e;
  }
  await logActivity(req.user.id, 'ORDER_CREATED', 'order', order.id, { productId: p.id, type: d.orderType });
  await notifyAndEmail(p.owner_id, 'NEW_ORDER', 'طلب جديد على إعلانك في UniMarket',
    `لديك طلب جديد (${typeLabel[d.orderType]}) على «${p.title}» عبر منصة UniMarket`, order.id);
  res.status(201).json(camel(order));
}));

r.get('/mine', wrap(async (req, res) => {
  const { rows } = await pool.query(`${LIST_SQL} WHERE o.requester_id=$1 ORDER BY o.created_at DESC`, [req.user.id]);
  res.json(camel(rows));
}));

r.get('/incoming', wrap(async (req, res) => {
  const { rows } = await pool.query(`${LIST_SQL} WHERE p.owner_id=$1 ORDER BY o.created_at DESC`, [req.user.id]);
  res.json(camel(rows));
}));

r.patch('/:id(\\d+)/status', wrap(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED', 'RETURNED']) }), req.body);
  const me = req.user.id;

  const result = await tx(async (db) => {
    const { rows: [o] } = await db.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!o) throw new HttpError(404, 'الطلب غير موجود');
    const { rows: [p] } = await db.query('SELECT * FROM products WHERE id=$1 FOR UPDATE', [o.product_id]);
    const owner = p.owner_id === me, requester = o.requester_id === me;
    if (!owner && !requester) throw new HttpError(403, 'ليس لديك صلاحية على هذا الطلب');
    const need = (ok, msg) => { if (!ok) throw new HttpError(403, msg); };
    const cur = o.status;
    const set = {};      // extra order columns

    switch (status) {
      case 'ACCEPTED':
        need(owner && cur === 'PENDING', 'فقط صاحب الغرض يقبل طلباً معلّقاً');
        if (p.status !== 'AVAILABLE') throw new HttpError(409, 'الغرض لم يعد متاحاً');
        await db.query("UPDATE products SET status='RESERVED', updated_at=now() WHERE id=$1", [p.id]);
        await db.query("UPDATE orders SET status='REJECTED', updated_at=now() WHERE product_id=$1 AND id<>$2 AND status='PENDING'", [p.id, o.id]);
        break;
      case 'REJECTED':
        need(owner && cur === 'PENDING', 'فقط صاحب الغرض يرفض طلباً معلّقاً');
        break;
      case 'CANCELLED':
        need((cur === 'PENDING' && requester) || (cur === 'ACCEPTED' && (owner || requester)), 'لا يمكن إلغاء الطلب في حالته الحالية');
        set.cancelled_by = me;
        if (cur === 'ACCEPTED') await db.query("UPDATE products SET status='AVAILABLE', updated_at=now() WHERE id=$1", [p.id]);
        break;
      case 'COMPLETED':
        need(owner && cur === 'ACCEPTED', 'التسليم يؤكده صاحب الغرض بعد قبول الطلب');
        set.completed_at = new Date();
        await db.query('UPDATE products SET status=$1, updated_at=now() WHERE id=$2', [o.order_type === 'BORROW' ? 'BORROWED' : 'SOLD', p.id]);
        if (o.offered_product_id) await db.query("UPDATE products SET status='SOLD', updated_at=now() WHERE id=$1", [o.offered_product_id]);
        break;
      case 'RETURNED':
        need(owner && cur === 'COMPLETED' && o.order_type === 'BORROW', 'الإرجاع للاستعارة المسلّمة فقط');
        set.returned_at = new Date();
        await db.query("UPDATE products SET status='AVAILABLE', updated_at=now() WHERE id=$1", [p.id]);
        break;
    }
    const cols = Object.keys(set);
    const extra = cols.map((c, i) => `, ${c}=$${i + 3}`).join('');
    const { rows: [upd] } = await db.query(`UPDATE orders SET status=$1, updated_at=now()${extra} WHERE id=$2 RETURNING *`, [status, o.id, ...cols.map((c) => set[c])]);
    return { order: upd, notifyUser: owner ? o.requester_id : p.owner_id, title: p.title };
  });

  await logActivity(me, `ORDER_${status}`, 'order', result.order.id);
  await notify(result.notifyUser, `ORDER_${status}`, `تم تحديث حالة الطلب على «${result.title}» إلى: ${statusLabel[status]}`, result.order.id);
  res.json(camel(result.order));
}));

export default r;
