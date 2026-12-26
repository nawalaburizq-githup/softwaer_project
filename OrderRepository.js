/** Minimal for now; the full borrow/exchange cycle will be added here module by module. */
export class OrderRepository {
  #db;
  constructor({ db }) { this.#db = db; }

  async existsActiveForProduct(productId) {
    const { rowCount } = await this.#db.query(
      "SELECT 1 FROM orders WHERE product_id = $1 AND status IN ('ACCEPTED','DELIVERED') LIMIT 1", [productId]);
    return rowCount > 0;
  }
}
