export class ReportRepository {
  constructor({ db }) { this.db = db; }

  async exists(productId) {
    return (await this.db.query('SELECT 1 FROM products WHERE id=$1 AND deleted_at IS NULL', [productId])).rowCount > 0;
  }

  async insert(userId, d) {
    const { rows: [rep] } = await this.db.query(
      'INSERT INTO reports (reporter_id,product_id,reason,details) VALUES ($1,$2,$3,$4) RETURNING *',
      [userId, d.productId, d.reason, d.details ?? null]);
    return rep;
  }

  async list(status) {
    const { rows } = await this.db.query(
      `SELECT r.id, r.reason, r.details, r.status, r.created_at, r.product_id,
              p.title AS product_title, p.status AS product_status, u.full_name AS reporter
       FROM reports r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.reporter_id
       WHERE r.status=$1 ORDER BY r.created_at DESC`, [status]);
    return rows;
  }

  async review(id, actor, status) {
    const { rows } = await this.db.query(
      'UPDATE reports SET status=$1, reviewed_by=$2, reviewed_at=now() WHERE id=$3 RETURNING *', [status, actor, id]);
    return rows[0];
  }

  async hideProduct(productId) {
    const hidden = await this.db.query(
      "UPDATE products SET status='HIDDEN', updated_at=now() WHERE id=$1 AND status='AVAILABLE' AND deleted_at IS NULL RETURNING id", [productId]);
    if (!hidden.rows.length) return false;
    await this.db.query("UPDATE orders SET status='REJECTED',updated_at=now() WHERE product_id=$1 AND status='PENDING'", [productId]);
    return true;
  }
}
