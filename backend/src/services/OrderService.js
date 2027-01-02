import { readWhatsApp } from '../whatsapp.js';
import { HttpError } from '../utils.js';

const typeLabel = { BORROW: 'استعارة', EXCHANGE: 'تبادل' };
const statusLabel = { ACCEPTED: 'مقبول', REJECTED: 'مرفوض', CANCELLED: 'ملغي', COMPLETED: 'تم التسليم', RETURNED: 'تم الإرجاع' };

export function createOrderService(orders, transaction, notifications, logActivity) {
  async function create(userId, d) {
    const { p, order } = await transaction(async repo => {
      const p = await repo.lockProduct(d.productId);
      if (!p) throw new HttpError(404, 'الغرض غير موجود');
      if (p.owner_id === userId) throw new HttpError(400, 'لا يمكنك طلب غرضك الخاص');
      if (p.status !== 'AVAILABLE') throw new HttpError(409, 'الغرض غير متاح حالياً');
      if (p.offer_type !== d.orderType) throw new HttpError(400, 'نوع الطلب لا يطابق العرض');
      const order = await repo.insert(userId, d);
      if (!order) throw new HttpError(409, 'لديك طلب معلّق لهذا الغرض بالفعل');
      return { p, order };
    });
    await logActivity(userId, 'ORDER_CREATED', 'order', order.id, { productId: p.id, type: d.orderType });
    await notifications.notifyAndEmail(p.owner_id, 'NEW_ORDER', 'طلب جديد على إعلانك في UniMarket',
      `لديك طلب جديد (${typeLabel[d.orderType]}) على «${p.title}» عبر منصة UniMarket`, order.id);
    return order;
  }

  async function changeStatus(me, id, status) {
    const result = await transaction(async repo => {
      // Lock products before orders for competing approvals.
      const p = await repo.lockProductForOrder(id);
      if (!p || p.deleted_at) throw new HttpError(404, 'الإعلان غير موجود');
      const o = await repo.lockOrder(id);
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
          await repo.setProductStatus(p.id, 'RESERVED');
          rejected = await repo.rejectOthers(p.id, o.id);
          break;
        case 'REJECTED':
          need(owner && cur === 'PENDING', 'فقط صاحب الغرض يرفض طلباً معلّقاً');
          break;
        case 'CANCELLED':
          need((cur === 'PENDING' && requester) || (cur === 'ACCEPTED' && (owner || requester)), 'لا يمكن إلغاء الطلب في حالته الحالية');
          set.cancelled_by = me;
          if (cur === 'ACCEPTED') await repo.setProductStatus(p.id, 'AVAILABLE');
          break;
        case 'COMPLETED':
          need(owner && cur === 'ACCEPTED', 'التسليم يؤكده صاحب الغرض بعد قبول الطلب');
          set.completed_at = new Date();
          await repo.setProductStatus(p.id, o.order_type === 'BORROW' ? 'BORROWED' : 'EXCHANGED');
          break;
        case 'RETURNED':
          need(owner && cur === 'COMPLETED' && o.order_type === 'BORROW', 'الإرجاع للاستعارة المسلّمة فقط');
          set.returned_at = new Date();
          await repo.setProductStatus(p.id, 'AVAILABLE');
          break;
        default: throw new HttpError(400, 'حالة غير صالحة');
      }
      const upd = await repo.updateStatus(o.id, status, set);
      return { rejected, order: upd, notifyUser: owner ? o.requester_id : p.owner_id, title: p.title };
    });

    await logActivity(me, `ORDER_${status}`, 'order', result.order.id);
    await Promise.all(result.rejected.map(r => notifications.notify(r.requester_id, 'ORDER_REJECTED', 'تم قبول طلب آخر على ' + result.title, r.id)));
    await notifications.notify(result.notifyUser, `ORDER_${status}`, `تم تحديث حالة الطلب على «${result.title}» إلى: ${statusLabel[status]}`, result.order.id);
    return result.order;
  }

  async function contact(userId, id) {
    const peer = await orders.contact(id, userId);
    if (!peer) throw new HttpError(403, 'التواصل غير متاح لهذا الطلب');
    const phone = readWhatsApp(peer.phone);
    if (!phone) throw new HttpError(404, 'لم يشارك الطرف الآخر رقم واتساب');
    return { phone };
  }

  return { create, changeStatus, contact, list: (userId, incoming) => orders.list(userId, incoming) };
}
