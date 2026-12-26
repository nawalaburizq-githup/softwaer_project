import { HttpError } from '../utils.js';

export class ProductService {
  constructor(repository) { this.repository = repository; }

  async save(user, data, id) {
    if (id) await this.repository.lockEditable(id, user);
    const category = await this.repository.category(data.categoryId);
    if (category === 'Books') {
      if (!data.condition || data.materialFormat) throw new HttpError(400, 'أدخل حالة الكتاب فقط بدون صيغة سلايدات');
    } else if (category === 'Slides') {
      if (!data.materialFormat || data.condition || data.isbn) throw new HttpError(400, 'اختر صيغة السلايدات بدون حالة كتاب أو ISBN');
    } else throw new HttpError(400, 'اختر الكتب أو السلايدات');
    return this.repository.save(user.id, data, id);
  }

  async remove(user, id) {
    await this.repository.lockEditable(id, user);
    await this.repository.remove(id);
  }
}
