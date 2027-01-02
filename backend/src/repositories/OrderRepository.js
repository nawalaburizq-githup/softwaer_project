const LIST_SQL = `SELECT o.*, p.title AS product_title, p.loan_period, p.exchange_want, p.pickup_place, p.owner_id, owner_user.full_name AS owner_name, u.full_name AS requester_name
  FROM orders o JOIN products p ON p.id = o.product_id JOIN users u ON u.id = o.requester_id JOIN users owner_user ON owner_user.id=p.owner_id`;

export class OrderRepository {
  #db;
  constructor({ db }) { this.#db = db; }

  async existsActiveForProduct(productId) {
    const { rowCount } = await this.#db.query(
      "SELECT 1 FROM orders WHERE product_id = $1 AND status IN ('PENDING','ACCEPTED') LIMIT 1", [productId]);
    return rowCount > 0;
  }

  async list(userId, incoming) {
    const field = incoming ? 'p.owner_id' : 'o.requester_id';
    return (await this.#db.query(LIST_SQL + ' WHERE ' + field + '=$1 ORDER BY o.created_at DESC', [userId])).rows;
  }

  // Authorize and select only the other participant's number in a single snapshot.
  async contact(orderId, userId) {
    const { rows } = await this.#db.query(
      `SELECT peer.phone
       FROM orders o JOIN products p ON p.id = o.product_id
       JOIN users peer ON peer.id = CASE WHEN p.owner_id = $2 THEN o.requester_id ELSE p.owner_id END
       WHERE o.id = $1 AND $2 IN (p.owner_id, o.requester_id)
         AND p.deleted_at IS NULL AND peer.is_active
         AND (o.status = 'ACCEPTED' OR (o.status = 'COMPLETED' AND o.order_type = 'BORROW'))`,
      [orderId, userId]);
    return rows[0];
  }

  async lockProduct(id) {
    return (await this.#db.query('SELECT * FROM products WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [id])).rows[0];
  }

  async insert(userId, d) {
    const { rows: [order] } = await this.#db.query(
      `INSERT INTO orders(product_id,requester_id,order_type,exchange_offer_text,borrow_start,borrow_end,note)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (product_id, requester_id)
       WHERE status='PENDING' DO NOTHING RETURNING *`,
      [d.productId, userId, d.orderType, d.exchangeOfferText ?? null, d.borrowStart ?? null, d.borrowEnd ?? null, d.note ?? null]);
    return order;
  }

  async lockProductForOrder(id) {
    return (await this.#db.query(
      'SELECT * FROM products WHERE id=(SELECT product_id FROM orders WHERE id=$1) FOR UPDATE', [id])).rows[0];
  }

  async lockOrder(id) {
    return (await this.#db.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id])).rows[0];
  }

  setProductStatus(id, status) {
    return this.#db.query('UPDATE products SET status=$1, updated_at=now() WHERE id=$2', [status, id]);
  }

  async rejectOthers(productId, orderId) {
    return (await this.#db.query(
      "UPDATE orders SET status='REJECTED', updated_at=now() WHERE product_id=$1 AND id<>$2 AND status='PENDING' RETURNING id, requester_id",
      [productId, orderId])).rows;
  }

  async updateStatus(id, status, set) {
    const cols = Object.keys(set);
    const extra = cols.map((c, i) => `, ${c}=$${i + 3}`).join('');
    const { rows: [upd] } = await this.#db.query(`UPDATE orders SET status=$1, updated_at=now()${extra} WHERE id=$2 RETURNING *`, [status, id, ...cols.map((c) => set[c])]);
    return upd;
  }
}
