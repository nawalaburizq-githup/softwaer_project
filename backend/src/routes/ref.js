import { Router } from 'express';
import { pool } from '../db.js';
import { ReferenceRepository } from '../repositories/reference.js';
import { wrap, camel } from '../utils.js';

const r = Router();
const references = new ReferenceRepository(pool);
for (const name of ['categories', 'majors', 'universities']) {
  r.get('/' + name, wrap(async (_q, res) => res.json(camel(await references[name]()))));
}
export default r;
