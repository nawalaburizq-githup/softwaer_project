
export class ReferenceRepository {
  constructor(db) {
    this.db = db;
  }

  async categories() {
    return (await this.db.query("SELECT id,name,parent_id FROM categories WHERE name IN ('Books','Slides') ORDER BY name")).rows;
  }

  async majors() {
    return (await this.db.query('SELECT id,name,faculty FROM majors ORDER BY name')).rows;
  }

  async universities() {
    return (await this.db.query('SELECT id,name,city FROM universities ORDER BY name')).rows;
  }

  async courses({ universityId, majorId }) {
    const result = await this.db.query(
      `SELECT c.id, c.university_id, u.name AS university_name, c.major_id, m.name AS major_name,
              c.course_code, c.course_name, c.source_url
       FROM academic_courses c
       JOIN universities u ON u.id = c.university_id
       JOIN majors m ON m.id = c.major_id
       WHERE ($1::bigint IS NULL OR c.university_id = $1)
         AND ($2::bigint IS NULL OR c.major_id = $2)
       ORDER BY u.name, m.name, c.course_code`,
      [universityId ?? null, majorId ?? null]);
    return result.rows;
  }
}
