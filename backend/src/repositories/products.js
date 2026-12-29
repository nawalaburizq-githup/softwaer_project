import { HttpError } from '../utils.js';

// Same filters for the page query and the count query ($1..$7)
const FILTER = `
  p.deleted_at IS NULL AND p.offer_type IN ('BORROW','EXCHANGE')
  AND ($2::bigint IS NULL OR p.category_id = $2::bigint)
  AND ($3::text IS NULL OR p.offer_type = $3::text)
  AND ($4::bigint IS NULL OR p.major_id = $4::bigint)
  AND ($5::bigint IS NULL OR p.university_id = $5::bigint)
  AND ($6::text IS NULL OR p.material_format = $6::text)
  AND ($7::text IS NULL OR p.doctor_name ILIKE $7::text)
  AND ($1::text IS NULL
       OR EXISTS (SELECT 1 FROM majors m WHERE m.id=p.major_id AND m.name ILIKE '%' || $1::text || '%')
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
  + (CASE WHEN $8::bigint IS NOT NULL AND p.major_id = $8::bigint THEN 1.5 ELSE 0 END)
  + (CASE WHEN $9::bigint IS NOT NULL AND p.university_id = $9::bigint THEN 1 ELSE 0 END))`;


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

  async listMine(ownerId) {
    const { rows } = await this.db.query('SELECT * FROM products WHERE owner_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC', [ownerId]);
    return rows;
  }

  async findById(id) {
    const { rows } = await this.db.query(
      'SELECT p.*, u.full_name AS owner_name FROM products p JOIN users u ON u.id=p.owner_id WHERE p.id=$1 AND p.deleted_at IS NULL', [id]);
    return rows[0];
  }

  incrementViews(id) {
    return this.db.query('UPDATE products SET view_count = view_count + 1 WHERE id=$1', [id]);
  }

  async subscribers(categoryId, ownerId) {
    const { rows } = await this.db.query('SELECT user_id FROM user_notification_categories WHERE category_id=$1 AND user_id<>$2', [categoryId, ownerId]);
    return rows;
  }

  async setHidden(id, hidden) {
    const { rows } = await this.db.query(
      "UPDATE products SET status=$2, updated_at=now() WHERE id=$1 AND deleted_at IS NULL AND status IN ('AVAILABLE','HIDDEN') RETURNING *",
      [id, hidden ? 'HIDDEN' : 'AVAILABLE']);
    return rows[0];
  }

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
  }

  async remove(id) {
    await this.db.query("UPDATE products SET deleted_at=now(),status='HIDDEN' WHERE id=$1", [id]);
  }

  async search({ availability, doctor, q, categoryId, offerType, majorId, universityId, materialFormat, sort, page, size }, prefs) {
    const visibility = availability === 'staff' ? '' :
      availability === 'all' ? " AND p.status <> 'HIDDEN'" : " AND p.status = 'AVAILABLE'";
    const filters = [q || null, categoryId ?? null, offerType ?? null, majorId ?? null, universityId ?? null, materialFormat ?? null, doctor ? '%' + doctor + '%' : null];
    const rank = sort === 'new' ? '' : SCORE + ' DESC, ';
    const args = sort === 'new' ? filters : [...filters, prefs?.preferredMajorId ?? null, prefs?.preferredUniversityId ?? null];
    const { rows } = await this.db.query(
      `SELECT p.*, u.full_name AS owner_name FROM products p JOIN users u ON u.id=p.owner_id WHERE ${FILTER}${visibility} ORDER BY ${rank}p.created_at DESC,p.id DESC LIMIT $${args.length+1} OFFSET $${args.length+2}`,
      [...args, size, page * size]);
    const { rows: [total] } = await this.db.query(`SELECT count(*) FROM products p WHERE ${FILTER}${visibility}`, filters);
    return { rows, total: Number(total.count) };
  }
}
