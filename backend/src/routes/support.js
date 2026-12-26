import { Router } from 'express';
import { z } from 'zod';
import { ObjectId } from 'mongodb';
import { mongoDb } from '../db.js';
import { required, requireRole } from '../middleware/auth.js';
import { HttpError, parse, wrap } from '../utils.js';

const r = Router();
r.use(required);
const messages = () => mongoDb().collection('support_messages');
const messageSchema = z.object({
  to: z.enum(['admin', 'mod']),
  kind: z.string().trim().min(1).max(80),
  ref: z.string().trim().max(80).optional(),
  text: z.string().trim().min(10).max(400),
}).strict();
const view = ({ _id, ...message }) => ({ id: String(_id), ...message });
const inbox = user => user.role === 'ADMIN' ? {} : { to: 'mod' };

r.post('/', wrap(async (req, res) => {
  const data = parse(messageSchema, req.body);
  const message = { ...data, from: req.user.id, status: 'open', createdAt: new Date() };
  const { insertedId } = await messages().insertOne(message);
  res.status(201).json({ id: String(insertedId), ...message });
}));

async function list(filter, query) {
  const page = parse(z.coerce.number().int().min(0).max(100000).default(0), query.page);
  const rows = await messages().find(filter).sort({ createdAt: -1, _id: -1 }).skip(page * 50).limit(50).toArray();
  return rows.map(view);
}
r.get('/mine', wrap(async (req, res) => res.json(await list({ from: req.user.id }, req.query))));
r.use(requireRole('ADMIN', 'MODERATOR'));
r.get('/inbox', wrap(async (req, res) => res.json(await list(inbox(req.user), req.query))));
r.patch('/:id/resolve', wrap(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) throw new HttpError(400, 'رقم الرسالة غير صحيح');
  const result = await messages().updateOne(
    { _id: new ObjectId(req.params.id), ...inbox(req.user), status: 'open' },
    { $set: { status: 'resolved', resolvedBy: req.user.id, resolvedAt: new Date() } });
  if (!result.matchedCount) throw new HttpError(404, 'الرسالة غير موجودة أو تمت معالجتها');
  res.sendStatus(204);
}));

export default r;
