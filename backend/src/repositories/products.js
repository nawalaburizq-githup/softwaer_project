import { HttpError } from '../utils.js';

// Same filters for the page query and the count query ($1..$6)
const FILTER = `
  p.deleted_at IS NULL AND p.status = 'AVAILABLE' AND p.offer_type IN ('BORROW','EXCHANGE')
  AND ($2::bigint IS NULL OR p.category_id = $2::bigint)
  AND ($3::text IS NULL OR p.offer_type = $3::text)
  AND ($4::bigint IS NULL OR p.major_id = $4::bigint)
  AND ($5::bigint IS NULL OR p.university_id = $5::bigint)
  AND ($6::text IS NULL OR p.material_format = $6::text)
  AND ($1::text IS NULL
       OR p.title ILIKE '%' || $1::text || '%'
       OR p.course_name ILIKE '%' || $1::text || '%'
       OR p.doctor_name ILIKE '%' || $1::text || '%'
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


// SQL identifiers come only from this fixed mapping.
const fields = {
  category_id:'categoryId', major_id:'majorId', university_id:'universityId',
  title:'title', description:'description', course_code:'courseCode', course_name:'courseName',
  isbn:'isbn', author:'author', cover_image_url:'coverImageUrl', condition:'condition',
  offer_type:'offerType', doctor_name:'doctorName', material_format:'materialFormat',
  loan_period:'loanPeriod', exchange_want:'exchangeWant', pickup_place:'pickupPlace',
};
const columns = Object.keys(fields);
const params = columns.map((_, i) => '$' + (i + 1));
const values = data => Object.values(fields).map(key => data[key] ?? null);

export class ProductRepository {
  constructor(db) { this.db = db; }

  async category(id) {
    const { rows } = await this.db.query('SELECT name FROM categories WHERE id=$1', [id]);
    return rows[0]?.name;
  }

  async save(ownerId, data, id) {
    const sql = id
      ? `UPDATE products SET (${columns}) = (${params}), updated_at=now() WHERE id=$${params.length+1} RETURNING *`
      : `INSERT INTO products (${columns},owner_id) VALUES (${params},$${params.length+1}) RETURNING *`;
    const { rows } = await this.db.query(sql, [...values(data), id ?? ownerId]);
    return rows[0];
  }

  async lockEditable(id, user) {
    const { rows: [p] } = await this.db.query('SELECT * FROM products WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [id]);
    if (!p) throw new HttpError(404, 'الإعلان غير موجود');
    if (p.owner_id !== user.id && user.role === 'STUDENT') throw new HttpError(403, 'لا تملك هذا الإعلان');
    if (p.status !== 'AVAILABLE') throw new HttpError(409, 'لا يمكن تغيير إعلان غير متاح');
    const pending = await this.db.query("SELECT 1 FROM orders WHERE product_id=$1 AND status IN ('PENDING','ACCEPTED') LIMIT 1", [id]);
    if (pending.rows.length) throw new HttpError(409, 'أنهِ الطلبات الجارية أولاً');
  }

  async remove(id) {
    await this.db.query("UPDATE products SET deleted_at=now(),status='HIDDEN' WHERE id=$1", [id]);
  }

  async search({ q, categoryId, offerType, majorId, universityId, materialFormat, sort, page, size }, userId) {
    const filters = [q || null, categoryId ?? null, offerType ?? null, majorId ?? null, universityId ?? null, materialFormat ?? null];
    const prefs = userId ? (await this.db.query('SELECT preferred_major_id, preferred_university_id FROM user_preferences WHERE user_id=$1',[userId])).rows[0] : null;
    const rank = sort === 'new' ? '' : SCORE + ' DESC, ';
    const args = sort === 'new' ? filters : [...filters, prefs?.preferred_major_id ?? null, prefs?.preferred_university_id ?? null];
    const { rows } = await this.db.query(
      `SELECT p.* FROM products p WHERE ${FILTER} ORDER BY ${rank}p.created_at DESC,p.id DESC LIMIT $${args.length+1} OFFSET $${args.length+2}`,
      [...args, size, page * size]);
    const { rows: [total] } = await this.db.query(`SELECT count(*) FROM products p WHERE ${FILTER}`, filters);
    return { rows, total: Number(total.count) };
  }
}
