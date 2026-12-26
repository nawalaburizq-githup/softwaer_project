export class AdminRepository {
  constructor({ db }) { this.db = db; }

  async dashboard() {
    const one = async (sql) => Number((await this.db.query(sql)).rows[0].count);
    const [users, productsTotal, productsAvailable, ordersCompleted, ordersPending, reportsPending] = await Promise.all([
      one('SELECT count(*) FROM users'),
      one('SELECT count(*) FROM products WHERE deleted_at IS NULL'),
      one("SELECT count(*) FROM products WHERE deleted_at IS NULL AND status='AVAILABLE'"),
      one("SELECT count(*) FROM orders WHERE status IN ('COMPLETED','RETURNED')"),
      one("SELECT count(*) FROM orders WHERE status='PENDING'"),
      one("SELECT count(*) FROM reports WHERE status='PENDING'"),
    ]);
    const rows = async (sql) => (await this.db.query(sql)).rows.map((r) => ({ label: r.label, value: Number(r.value) }));
    return {
      users, productsTotal, productsAvailable, ordersCompleted, ordersPending, reportsPending,
      productsByCategory: await rows(`SELECT c.name AS label, count(p.id) AS value FROM categories c
        LEFT JOIN products p ON p.category_id=c.id AND p.deleted_at IS NULL WHERE c.name IN ('Books','Slides') GROUP BY c.name ORDER BY value DESC`),
      productsByOfferType: await rows('SELECT offer_type AS label, count(*) AS value FROM products WHERE deleted_at IS NULL GROUP BY offer_type ORDER BY value DESC'),
      topMajors: await rows(`SELECT m.name AS label, count(*) AS value FROM products p JOIN majors m ON m.id=p.major_id
        WHERE p.deleted_at IS NULL GROUP BY m.name ORDER BY value DESC LIMIT 5`),
    };
  }

  async users() {
    const { rows } = await this.db.query('SELECT id, full_name, student_number, email, role, is_active, university_id, major_id, created_at FROM users ORDER BY id');
    return rows;
  }

  async updateUser(id, d) {
    const { rows: [u] } = await this.db.query(
      `UPDATE users SET role=COALESCE($1,role), is_active=COALESCE($2,is_active), updated_at=now() WHERE id=$3
       RETURNING id, full_name, email, role, is_active`, [d.role ?? null, d.active ?? null, id]);
    return u;
  }

  async existingBooks(adminId) {
    const { rows } = await this.db.query(
      `SELECT title,doctor_name,isbn FROM products WHERE owner_id=$1 AND deleted_at IS NULL
       AND category_id=(SELECT id FROM categories WHERE name='Books')`, [adminId]);
    return rows;
  }

  lockOwner(id) {
    return this.db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [id]);
  }

  async bookCategory() {
    return (await this.db.query("SELECT id FROM categories WHERE name='Books'")).rows[0];
  }

  async importBooks(adminId, filename, cat, summary) {
    if (summary.validRows) {
      await this.db.query(
        `INSERT INTO products (owner_id,category_id,title,doctor_name,isbn,condition,offer_type,loan_period)
         SELECT $1,$2,b.title,b."doctorName",b.isbn,'GOOD','BORROW','AGREED'
         FROM jsonb_to_recordset($3::jsonb) AS b(title text,"doctorName" text,isbn text)`,
        [adminId, cat.id, JSON.stringify(summary.valid)]);
    }
    const { rows: [job] } = await this.db.query(
      `INSERT INTO import_jobs (admin_id,file_name,total_rows,success_rows,failed_rows,status)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,status`,
      [adminId, filename.slice(0,255), summary.totalRows, summary.validRows, summary.failedRows,
       summary.validRows ? 'COMPLETED' : 'FAILED']);
    return job;
  }
}
