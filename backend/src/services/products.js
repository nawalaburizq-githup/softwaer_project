import { HttpError } from '../utils.js';

async function checkEditable(products, orders, id, user) {
  await products.lockEditable(id, user);
  if (await orders.existsActiveForProduct(id)) throw new HttpError(409, 'أنهِ الطلبات الجارية أولاً');
}

export class ProductService {
  constructor({ products, preferences, transaction }) {
    this.products = products;
    this.preferences = preferences;
    this.transaction = transaction;
  }

  async search(filters, user) {
    if (filters.availability === 'staff' && !['ADMIN', 'MODERATOR'].includes(user?.role))
      throw new HttpError(403, 'ليست لديك صلاحية');
    const userId = user?.id;
    const prefs = userId && filters.sort !== 'new' ? await this.preferences.findByUserId(userId) : null;
    return this.products.search(filters, prefs);
  }

  listMine(id) { return this.products.listMine(id); }
  subscribers(categoryId, ownerId) { return this.products.subscribers(categoryId, ownerId); }

  async getById(id, user) {
    const p = await this.products.findById(id);
    const privileged = user && (['ADMIN','MODERATOR'].includes(user.role) || user.id === p?.owner_id);
    if (!p || p.offer_type === 'SALE' || (p.status === 'HIDDEN' && !privileged))
      throw new HttpError(404, 'الغرض غير موجود');
    this.products.incrementViews(p.id).catch(() => {});
    return p;
  }

  async setHidden(id, hidden) {
    const p = await this.products.setHidden(id, hidden);
    if (!p) throw new HttpError(409, 'لا يمكن تغيير حالة الإعلان');
    return p;
  }

  save(user, data, id) {
    return this.transaction(async (products, orders) => {
      if (id) await checkEditable(products, orders, id, user);
      const category = await products.category(data.categoryId);
      if (category === 'Books') {
        if (!data.condition || data.materialFormat) throw new HttpError(400, 'أدخل حالة الكتاب فقط بدون صيغة سلايدات');
      } else if (category === 'Slides') {
        if (!data.materialFormat || data.condition || data.isbn) throw new HttpError(400, 'اختر صيغة السلايدات بدون حالة كتاب أو ISBN');
      } else throw new HttpError(400, 'اختر الكتب أو السلايدات');
      return products.save(user.id, data, id);
    });
  }

  remove(user, id) {
    return this.transaction(async (products, orders) => {
      await checkEditable(products, orders, id, user);
      await products.remove(id);
    });
  }
}
