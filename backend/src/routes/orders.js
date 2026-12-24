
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
  orderType: z.enum(['BORROW', 'EXCHANGE']),
  exchangeOfferText: z.string().trim().min(1).max(150).nullish(),
  borrowStart: z.string().date().nullish(),
  borrowEnd: z.string().date().nullish(),
  note: z.string().max(1000).nullish(),
}).strict().refine(d => d.orderType === 'EXCHANGE'
  ? d.exchangeOfferText && !d.borrowStart && !d.borrowEnd
  : !d.exchangeOfferText && (!d.borrowEnd || (d.borrowStart && d.borrowStart <= d.borrowEnd)),
  { message: 'تحقق من عرض التبادل أو تواريخ الاستعارة', path: ['orderType'] });

const LIST_SQL = `SELECT o.*, p.title AS product_title, p.loan_period, p.exchange_want, p.pickup_place, p.owner_id, u.full_name AS requester_name
  FROM orders o JOIN products p ON p.id = o.product_id JOIN users u ON u.id = o.requester_id`;

const typeLabel = { BORROW: 'استعارة', EXCHANGE: 'تبادل' };
const statusLabel = { ACCEPTED: 'مقبول', REJECTED: 'مرفوض', CANCELLED: 'ملغي', COMPLETED: 'تم التسليم', RETURNED: 'تم الإرجاع' };

r.post('/', wrap(async (req, res) => {
  const d = parse(orderSchema, req.body);
  const { p, order } = await tx(async db => {
    const { rows: [p] } = await db.query('SELECT * FROM products WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [d.productId]);
    if (!p) throw new HttpError(404, 'الغرض غير موجود');
    if (p.owner_id === req.user.id) throw new HttpError(400, 'لا يمكنك طلب غرضك الخاص');
    if (p.status !== 'AVAILABLE') throw new HttpError(409, 'الغرض غير متاح حالياً');
    if (p.offer_type !== d.orderType) throw new HttpError(400, 'نوع الطلب لا يطابق العرض');
    const { rows: [order] } = await db.query(
      `INSERT INTO orders(product_id,requester_id,order_type,exchange_offer_text,borrow_start,borrow_end,note)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (product_id, requester_id)
       WHERE status='PENDING' DO NOTHING RETURNING *`,
      [p.id, req.user.id, d.orderType, d.exchangeOfferText ?? null, d.borrowStart ?? null, d.borrowEnd ?? null, d.note ?? null]);
    if (!order) throw new HttpError(409, 'لديك طلب معلّق لهذا الغرض بالفعل');
    return { p, order };
  });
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
    // Lock the product first for every transition, including competing approvals.
    const { rows: [p] } = await db.query(
      'SELECT * FROM products WHERE id=(SELECT product_id FROM orders WHERE id=$1) FOR UPDATE', [req.params.id]);
    if (!p || p.deleted_at) throw new HttpError(404, 'الإعلان غير موجود');
    const { rows: [o] } = await db.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!o) throw new HttpError(404, 'الطلب غير موجود');
    if (o.order_type !== p.offer_type || o.order_type === 'SALE') throw new HttpError(409, 'هذا الطلب غير متوافق مع الإعلان');
    let rejected = [];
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
        rejected = (await db.query("UPDATE orders SET status='REJECTED', updated_at=now() WHERE product_id=$1 AND id<>$2 AND status='PENDING' RETURNING id, requester_id", [p.id, o.id])).rows;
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
        await db.query('UPDATE products SET status=$1, updated_at=now() WHERE id=$2', [o.order_type === 'BORROW' ? 'BORROWED' : 'EXCHANGED', p.id]);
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
    return { rejected, order: upd, notifyUser: owner ? o.requester_id : p.owner_id, title: p.title };
  });

  await logActivity(me, `ORDER_${status}`, 'order', result.order.id);
  await Promise.all(result.rejected.map(r => notify(r.requester_id, 'ORDER_REJECTED', 'تم قبول طلب آخر على ' + result.title, r.id)));
  await notify(result.notifyUser, `ORDER_${status}`, `تم تحديث حالة الطلب على «${result.title}» إلى: ${statusLabel[status]}`, result.order.id);
  res.json(camel(result.order));
}));

export default r;
