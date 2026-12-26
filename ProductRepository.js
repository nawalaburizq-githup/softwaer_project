/**
 * Domain field -> column. THE place to change if the ERD uses different column names.
 * Keys are fixed here (never taken from user input), so building SQL from them is safe.
 */
const FIELD_MAP = {
  categoryId: 'category_id', majorId: 'major_id', universityId: 'university_id',
  title: 'title', description: 'description',
  doctorName: 'doctor_name', courseCode: 'course_code', courseName: 'course_name',
  isbn: 'isbn', author: 'author', coverImageUrl: 'cover_image_url',
  materialType: 'material_type', condition: 'condition', offerType: 'offer_type',
  maxBorrowDays: 'max_borrow_days', wantedDescription: 'wanted_description', status: 'status',
};

const toProduct = (r) => r && ({
  id: r.id, ownerId: r.owner_id, ownerName: r.owner_name ?? null,
  categoryId: r.category_id, majorId: r.major_id, universityId: r.university_id,
  title: r.title, description: r.description,
  doctorName: r.doctor_name, courseCode: r.course_code, courseName: r.course_name,
  isbn: r.isbn, author: r.author, coverImageUrl: r.cover_image_url,
  materialType: r.material_type, condition: r.condition, offerType: r.offer_type,
  maxBorrowDays: r.max_borrow_days, wantedDescription: r.wanted_description,
  status: r.status, viewCount: r.view_count, createdAt: r.created_at, updatedAt: r.updated_at,
});

// $1 q, $2 categoryId, $3 offerType, $4 materialType, $5 majorId, $6 universityId, $7 doctor
const FILTER = `
  p.deleted_at IS NULL AND p.status = 'AVAILABLE'
  AND ($2::bigint IS NULL OR p.category_id = $2::bigint)
  AND ($3::text IS NULL OR p.offer_type = $3::text)
  AND ($4::text IS NULL OR p.material_type = $4::text)
  AND ($5::bigint IS NULL OR p.major_id = $5::bigint)
  AND ($6::bigint IS NULL OR p.university_id = $6::bigint)
  AND ($7::text IS NULL OR p.doctor_name ILIKE '%' || $7::text || '%')
  AND ($1::text IS NULL
       OR p.title ILIKE '%' || $1::text || '%'
       OR p.doctor_name ILIKE '%' || $1::text || '%'
       OR p.course_name ILIKE '%' || $1::text || '%'
       OR p.author ILIKE '%' || $1::text || '%'
       OR p.isbn = $1::text
       OR similarity(p.title, $1::text) > 0.3)`;

/* Ranking score (higher = earlier). Ties: newest first.
   ISBN exact match 5 | title similarity x4 | title contains 2 | doctor similarity x2 | course similarity x1
   | preferred major 1.5 | preferred university 1                                                         */
const SCORE = `(
  CASE WHEN $1::text IS NULL THEN 0 ELSE
    (CASE WHEN p.isbn = $1::text THEN 5 ELSE 0 END)
    + similarity(p.title, $1::text) * 4
    + (CASE WHEN p.title ILIKE '%' || $1::text || '%' THEN 2 ELSE 0 END)
    + similarity(COALESCE(p.doctor_name,''), $1::text) * 2
    + similarity(COALESCE(p.course_name,''), $1::text)
  END
  + (CASE WHEN $8::bigint IS NOT NULL AND p.major_id = $8::bigint THEN 1.5 ELSE 0 END)
  + (CASE WHEN $9::bigint IS NOT NULL AND p.university_id = $9::bigint THEN 1 ELSE 0 END))`;

export class ProductRepository {
  #db;
  constructor({ db }) { this.#db = db; }

  async search(f, prefs) {
    const filterParams = [f.q ?? null, f.categoryId ?? null, f.offerType ?? null, f.materialType ?? null,
      f.majorId ?? null, f.universityId ?? null, f.doctor ?? null];
    const [page, count] = await Promise.all([
      this.#db.query(
        `SELECT p.*, u.full_name AS owner_name FROM products p JOIN users u ON u.id = p.owner_id
         WHERE ${FILTER} ORDER BY ${SCORE} DESC, p.created_at DESC LIMIT $10 OFFSET $11`,
        [...filterParams, prefs.majorId ?? null, prefs.universityId ?? null, f.size, f.page * f.size]),
      this.#db.query(`SELECT count(*)::int AS n FROM products p WHERE ${FILTER}`, filterParams),
    ]);
    return { items: page.rows.map(toProduct), total: count.rows[0].n };
  }

  async findById(id) {
    const { rows } = await this.#db.query(
      `SELECT p.*, u.full_name AS owner_name FROM products p JOIN users u ON u.id = p.owner_id
       WHERE p.id = $1 AND p.deleted_at IS NULL`, [id]);
    return toProduct(rows[0]);
  }

  async listByOwner(ownerId) {
    const { rows } = await this.#db.query(
      `SELECT p.*, u.full_name AS owner_name FROM products p JOIN users u ON u.id = p.owner_id
       WHERE p.owner_id = $1 AND p.deleted_at IS NULL ORDER BY p.created_at DESC`, [ownerId]);
    return rows.map(toProduct);
  }

  async create(ownerId, data) {
    const keys = Object.keys(FIELD_MAP).filter((k) => data[k] !== undefined && k !== 'status');
    const cols = ['owner_id', ...keys.map((k) => FIELD_MAP[k])];
    const values = [ownerId, ...keys.map((k) => data[k])];
    const { rows } = await this.#db.query(
      `INSERT INTO products (${cols.join(',')}) VALUES (${values.map((_, i) => `$${i + 1}`).join(',')}) RETURNING id`, values);
    return this.findById(rows[0].id);
  }

  async update(id, data) {
    const keys = Object.keys(FIELD_MAP).filter((k) => data[k] !== undefined);
    if (keys.length) {
      await this.#db.query(
        `UPDATE products SET ${keys.map((k, i) => `${FIELD_MAP[k]} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1`,
        [id, ...keys.map((k) => data[k])]);
    }
    return this.findById(id);
  }

  async softDelete(id) {
    await this.#db.query("UPDATE products SET deleted_at = now(), status = 'HIDDEN' WHERE id = $1", [id]);
  }

  async incrementViews(id) {
    await this.#db.query('UPDATE products SET view_count = view_count + 1 WHERE id = $1', [id]);
  }
}
