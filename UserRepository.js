/** Maps a DB row to the domain object. Renaming a column only touches this function. */
const toUser = (r) => r && ({
  id: r.id,
  universityNumber: r.university_number,
  fullName: r.full_name,
  email: r.email,
  passwordHash: r.password_hash,
  phone: r.phone,
  role: r.role,
  universityId: r.university_id,
  majorId: r.major_id,
  isActive: r.is_active,
});

/** Repository Pattern: the ONLY place that knows the users table. `db` is injected (a pg Pool or client). */
export class UserRepository {
  #db;
  constructor({ db }) { this.#db = db; }

  async findById(id) {
    const { rows } = await this.#db.query('SELECT * FROM users WHERE id = $1', [id]);
    return toUser(rows[0]);
  }
  async findByUniversityNumber(n) {
    const { rows } = await this.#db.query('SELECT * FROM users WHERE university_number = $1', [n]);
    return toUser(rows[0]);
  }
  async findByEmail(email) {
    const { rows } = await this.#db.query('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
    return toUser(rows[0]);
  }
  async existsByUniversityNumber(n) {
    const { rowCount } = await this.#db.query('SELECT 1 FROM users WHERE university_number = $1', [n]);
    return rowCount > 0;
  }
  async existsByEmail(email) {
    const { rowCount } = await this.#db.query('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email]);
    return rowCount > 0;
  }
  async createStudent(d) {
    const { rows } = await this.#db.query(
      `INSERT INTO users (university_number, full_name, email, password_hash, phone, university_id, major_id, role)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'STUDENT') RETURNING *`,
      [d.universityNumber, d.fullName, d.email, d.passwordHash, d.phone, d.universityId, d.majorId]);
    return toUser(rows[0]);
  }
  async createStaff(d) {
    const { rows } = await this.#db.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING *',
      [d.fullName, d.email, d.passwordHash, d.role]);
    return toUser(rows[0]);
  }
}
