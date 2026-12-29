import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { courseFilters } from '../validators/account.schemas.js';
import { wrap } from '../utils.js';

export function createReferenceRoutes(service) {
  const r = Router();
  r.get('/courses', validate(courseFilters, 'query'), wrap(async (req, res) => {
    res.json(await service.courses(req.query));
  }));
  for (const name of ['categories', 'majors', 'universities']) {
    r.get('/' + name, wrap(async (_req, res) => res.json(await service[name]())));
  }
  return r;
}
