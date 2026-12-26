export class PreferenceRepository {
  #db;
  constructor({ db }) { this.#db = db; }

  async findByUserId(userId) {
    const { rows } = await this.#db.query(
      'SELECT preferred_major_id, preferred_university_id FROM user_preferences WHERE user_id = $1', [userId]);
    const r = rows[0];
    return r ? { preferredMajorId: r.preferred_major_id, preferredUniversityId: r.preferred_university_id } : null;
  }
}
