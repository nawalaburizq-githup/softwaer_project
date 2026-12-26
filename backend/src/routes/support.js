import { Router } from 'express';
import { required, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { messageSchema, supportQuery, documentId, resolveSchema } from '../validators/account.schemas.js';
import { wrap } from '../utils.js';

export function createSupportRoutes(service) {
  const r = Router();
  r.use(required);
  r.post('/', validate(messageSchema), wrap(async (req, res) => {
    res.status(201).json(await service.submit(req.user.id, req.body));
  }));
  r.get('/mine', validate(supportQuery, 'query'), wrap(async (req, res) => {
    res.json(await service.mine(req.user.id, req.query.page));
  }));
  r.use(requireRole('ADMIN', 'MODERATOR'));
  r.get('/inbox', validate(supportQuery, 'query'), wrap(async (req, res) => {
    res.json(await service.inbox(req.user, req.query.page));
  }));
  r.patch('/:id/resolve', validate(documentId, 'params'), validate(resolveSchema), wrap(async (req, res) => {
    await service.resolve(req.user, req.params.id, req.body.reply);
    res.sendStatus(204);
  }));
  return r;
}
