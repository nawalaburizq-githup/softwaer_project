import { Router } from 'express';
import { required } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { orderSchema, statusSchema } from '../validators/order.schemas.js';
import { wrap, camel } from '../utils.js';

export function createOrderRoutes(service) {
  const r = Router();
  r.use(required);
  r.post('/', validate(orderSchema), wrap(async (req, res) => {
    res.status(201).json(camel(await service.create(req.user.id, req.body)));
  }));
  for (const path of ['mine', 'incoming']) {
    r.get('/' + path, wrap(async (req, res) => {
      res.json(camel(await service.list(req.user.id, path === 'incoming')));
    }));
  }
  r.get('/:id(\\d+)/contact', wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: 'رقم الطلب غير صالح' });
    res.set('Cache-Control', 'no-store').json(await service.contact(req.user.id, id));
  }));
  r.patch('/:id(\\d+)/status', validate(statusSchema), wrap(async (req, res) => {
    res.json(camel(await service.changeStatus(req.user.id, req.params.id, req.body.status)));
  }));
  return r;
}
