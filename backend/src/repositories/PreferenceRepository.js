export class PreferenceRepository {
  #db;
  constructor({ db }) { this.#db = db; }

  async findByUserId(userId) {
    const { rows } = await this.#db.query(
      'SELECT preferred_major_id, preferred_university_id FROM user_preferences WHERE user_id = $1', [userId]);
    const r = rows[0];
    return r ? { preferredMajorId: r.preferred_major_id, preferredUniversityId: r.preferred_university_id } : null;
  }

  async read(userId) {
    const { rows: [p] } = await this.#db.query('SELECT * FROM user_preferences WHERE user_id=$1', [userId]);
    const { rows: cats } = await this.#db.query('SELECT category_id FROM user_notification_categories WHERE user_id=$1', [userId]);
    return {
      preferredMajorId: p?.preferred_major_id ?? null,
      preferredUniversityId: p?.preferred_university_id ?? null,
      preferredCity: p?.preferred_city ?? null,
      emailNotifications: p?.email_notifications ?? true,
      categoryIds: cats.map((c) => c.category_id),
    };
  }

  async save(userId, d) {
    await this.#db.query(
      `INSERT INTO user_preferences (user_id,preferred_major_id,preferred_university_id,preferred_city,email_notifications)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id) DO UPDATE SET preferred_major_id=EXCLUDED.preferred_major_id,
         preferred_university_id=EXCLUDED.preferred_university_id, preferred_city=EXCLUDED.preferred_city,
         email_notifications=EXCLUDED.email_notifications`,
      [userId, d.preferredMajorId ?? null, d.preferredUniversityId ?? null, d.preferredCity ?? null, d.emailNotifications ?? true]);
    await this.#db.query('DELETE FROM user_notification_categories WHERE user_id=$1', [userId]);
    for (const c of new Set(d.categoryIds ?? [])) {
      await this.#db.query('INSERT INTO user_notification_categories (user_id,category_id) VALUES ($1,$2)', [userId, c]);
    }
    return this.read(userId);
  }
}
