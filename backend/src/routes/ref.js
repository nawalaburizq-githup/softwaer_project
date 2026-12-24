import { Router } from 'express';
import { pool } from '../db.js';
import { ReferenceRepository } from '../repositories/reference.js';
import { z } from 'zod';
import { wrap, camel, parse } from '../utils.js';

const r = Router();
const references = new ReferenceRepository(pool);
const id = z.coerce.number().int().positive().safe().optional();
const filters = z.object({ universityId: id, majorId: id });
r.get('/courses', wrap(async (req, res) => {
  res.json(camel(await references.courses(parse(filters, req.query))));
}));
for (const name of ['categories', 'majors', 'universities']) {
  r.get('/' + name, wrap(async (_q, res) => res.json(camel(await references[name]()))));
}
export default r;
