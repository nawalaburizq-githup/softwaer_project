export class FavoriteRepository {
  constructor({ db }) { this.db = db; }

  async list(userId) {
    const { rows } = await this.db.query(
      `SELECT p.*, u.full_name AS owner_name FROM favorites f JOIN products p ON p.id = f.product_id JOIN users u ON u.id=p.owner_id
       WHERE f.user_id=$1 AND p.deleted_at IS NULL AND p.status <> 'HIDDEN' AND p.offer_type <> 'SALE' ORDER BY f.created_at DESC`, [userId]);
    return rows;
  }

  async add(userId, productId) {
    const { rowCount } = await this.db.query(
      `WITH visible AS (
         SELECT id FROM products WHERE id=$2 AND deleted_at IS NULL AND status <> 'HIDDEN' AND offer_type <> 'SALE'
       ), added AS (
         INSERT INTO favorites(user_id, product_id) SELECT $1, id FROM visible ON CONFLICT DO NOTHING
       ) SELECT id FROM visible`, [userId, productId]);
    return rowCount > 0;
  }

  remove(userId, productId) {
    return this.db.query('DELETE FROM favorites WHERE user_id=$1 AND product_id=$2', [userId, productId]);
  }
}
