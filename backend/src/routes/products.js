import { Router } from 'express';
import { required, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { productSchema, searchSchema, hiddenSchema } from '../validators/product.schemas.js';
import { wrap, camel } from '../utils.js';
import { logActivity } from '../services/activity.js';
import { notify } from '../services/notify.js';

export function createProductRoutes(products) {
  const r = Router();
  r.get('/', validate(searchSchema, 'query'), wrap(async (req, res) => {
    const filters = req.query;
    const { page, size } = filters;
    const { rows, total } = await products.search(filters, req.user?.id);
    res.json({ content: camel(rows), page, size, totalElements: total, totalPages: Math.ceil(total / size) });
  }));

  r.get('/mine', required, wrap(async (req, res) => {
    const rows = await products.listMine(req.user.id);
    res.json(camel(rows));
  }));

  r.get('/:id(\\d+)', wrap(async (req, res) => {
    res.json(camel(await products.getById(req.params.id, req.user)));
  }));

  r.post('/', required, validate(productSchema), wrap(async (req, res) => {
    const d = req.body;
    const p = await products.save(req.user, d);
    await logActivity(req.user.id, 'PRODUCT_CREATED', 'product', p.id, { title: p.title });
    // users who subscribed to this category get an in-app notification
    const subs = await products.subscribers(p.category_id, req.user.id);
    await Promise.all(subs.map((s) => notify(s.user_id, 'NEW_PRODUCT', `تم نشر إعلان جديد: ${p.title}`, p.id).catch(() => {})));
    res.status(201).json(camel(p));
  }));

  r.put('/:id(\\d+)', required, validate(productSchema), wrap(async (req, res) => {
    const data = req.body;
    const p = await products.save(req.user, data, req.params.id);
    await logActivity(req.user.id, 'PRODUCT_UPDATED', 'product', p.id);
    res.json(camel(p));
  }));

  r.delete('/:id(\\d+)', required, wrap(async (req, res) => {
    await products.remove(req.user, req.params.id);
    await logActivity(req.user.id, 'PRODUCT_DELETED', 'product', Number(req.params.id));
    res.status(204).end();
  }));

  r.patch('/:id(\\d+)/visibility', requireRole('MODERATOR', 'ADMIN'), validate(hiddenSchema), wrap(async (req, res) => {
    const p = await products.setHidden(req.params.id, req.body.hidden);
    await logActivity(req.user.id, 'PRODUCT_VISIBILITY', 'product', p.id, { hidden: req.body.hidden });
    res.json(camel(p));
  }));

  return r;
}
