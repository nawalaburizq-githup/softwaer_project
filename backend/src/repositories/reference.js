export class ReferenceRepository {
  constructor(db) {
    this.db = db;
  }

  async categories() {
    return (await this.db.query('SELECT id,name,parent_id FROM categories ORDER BY name')).rows;
  }

  async majors() {
    return (await this.db.query('SELECT id,name,faculty FROM majors ORDER BY name')).rows;
  }

  async universities() {
    return (await this.db.query('SELECT id,name,city FROM universities ORDER BY name')).rows;
  }
}
