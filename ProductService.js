import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../errors/AppError.js';

const TOGGLEABLE = ['AVAILABLE', 'HIDDEN'];
const isStaff = (u) => u?.role === 'ADMIN' || u?.role === 'MODERATOR';
const cleanIsbn = (s) => (s && String(s).trim() ? String(s).replace(/[\s-]/g, '') : null);

/**
 * Listing (book / slides) business rules. No SQL here and no HTTP here:
 * SQL lives in repositories, HTTP lives in routes.
 */
export class ProductService {
  #products; #orders; #prefs;

  constructor({ productRepository, orderRepository, preferenceRepository }) {
    this.#products = productRepository;
    this.#orders = orderRepository;
    this.#prefs = preferenceRepository;
  }

  /** Search + filter + rank + paginate. Preferred major/university only boost the ranking. */
  async search(filters, viewer) {
    const prefs = viewer ? (await this.#prefs.findByUserId(viewer.id)) ?? {} : {};
    const { items, total } = await this.#products.search(filters, {
      majorId: prefs.preferredMajorId ?? null,
      universityId: prefs.preferredUniversityId ?? null,
    });
    return { content: items, page: filters.page, size: filters.size, totalElements: total, totalPages: Math.ceil(total / filters.size) };
  }

  async getById(id, viewer) {
    const p = await this.#products.findById(id);
    if (!p) throw new NotFoundError('الغرض غير موجود', 'PRODUCT_NOT_FOUND');
    const privileged = viewer && (isStaff(viewer) || viewer.id === p.ownerId);
    if (p.status === 'HIDDEN' && !privileged) throw new NotFoundError('الغرض غير موجود', 'PRODUCT_NOT_FOUND');
    this.#products.incrementViews(id).catch(() => {});   // best effort
    return p;
  }

  listMine(user) { return this.#products.listByOwner(user.id); }

  async create(user, dto) {
    return this.#products.create(user.id, this.#normalize(dto));
  }

  async update(user, id, dto) {
    const p = await this.#require(id);
    if (p.ownerId !== user.id) throw new ForbiddenError('فقط صاحب الغرض يعدّل إعلانه');
    const data = this.#normalize(dto);
    // the owner may only toggle AVAILABLE <-> HIDDEN; every other status is driven by the request cycle
    if (dto.status && TOGGLEABLE.includes(p.status) && TOGGLEABLE.includes(dto.status)) data.status = dto.status;
    else delete data.status;
    return this.#products.update(id, data);
  }

  async remove(user, id) {
    const p = await this.#require(id);
    if (p.ownerId !== user.id && !isStaff(user)) throw new ForbiddenError('ليس لديك صلاحية على هذا الغرض');
    if (await this.#orders.existsActiveForProduct(id))
      throw new ConflictError('لا يمكن حذف غرض لديه طلب قيد التنفيذ', 'PRODUCT_HAS_ACTIVE_REQUEST');
    await this.#products.softDelete(id);   // soft delete keeps history for orders/reports
  }

  /** Moderator/admin only (enforced by authorize() on the route): hide or restore a listing. */
  async setHidden(id, hidden) {
    const p = await this.#require(id);
    if (hidden) return this.#products.update(id, { status: 'HIDDEN' });
    if (p.status !== 'HIDDEN') return p;
    return this.#products.update(id, { status: 'AVAILABLE' });
  }

  // ---- helpers ----
  async #require(id) {
    const p = await this.#products.findById(id);
    if (!p) throw new NotFoundError('الغرض غير موجود', 'PRODUCT_NOT_FOUND');
    return p;
  }

  /** Domain invariants (also checked by Zod at the edge, enforced again here). */
  #normalize(dto) {
    if (dto.offerType === 'BORROW' && !dto.maxBorrowDays)
      throw new BadRequestError('مدة الاستعارة مطلوبة', 'BORROW_DAYS_REQUIRED');
    if (dto.offerType === 'EXCHANGE' && !dto.wantedDescription?.trim())
      throw new BadRequestError('اكتب وصف الغرض المطلوب بالمقابل', 'WANTED_DESCRIPTION_REQUIRED');
    const data = {
      ...dto,
      isbn: cleanIsbn(dto.isbn),
      // condition only makes sense for printed material
      condition: dto.materialType === 'ELECTRONIC' ? null : dto.condition ?? 'GOOD',
    };
    return data;
  }
}
