import { Router } from 'express';
import { required } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { preferencesSchema, notificationQuery, documentId } from '../validators/account.schemas.js';
import { wrap } from '../utils.js';

export function createAccountRoutes(account, notices, lookupIsbn) {
  const favorites = Router();
  favorites.use(required);
  favorites.get('/', wrap(async (req, res) => res.json(await account.listFavorites(req.user.id))));
  favorites.put('/:productId(\\d+)', wrap(async (req, res) => {
    await account.addFavorite(req.user.id, req.params.productId);
    res.status(204).end();
  }));
  favorites.delete('/:productId(\\d+)', wrap(async (req, res) => {
    await account.removeFavorite(req.user.id, req.params.productId);
    res.status(204).end();
  }));

  const preferences = Router();
  preferences.use(required);
  preferences.get('/', wrap(async (req, res) => res.json(await account.preferences(req.user.id))));
  preferences.put('/', validate(preferencesSchema), wrap(async (req, res) => {
    res.json(await account.savePreferences(req.user.id, req.body));
  }));

  const notifications = Router();
  notifications.use(required);
  notifications.get('/', validate(notificationQuery, 'query'), wrap(async (req, res) => {
    res.json(await notices.list(req.user.id, req.query));
  }));
  notifications.get('/unread-count', wrap(async (req, res) => res.json({ count: await notices.unreadCount(req.user.id) })));
  notifications.post('/read-all', wrap(async (req, res) => {
    await notices.markAllRead(req.user.id);
    res.status(204).end();
  }));
  notifications.post('/:id/read', validate(documentId, 'params'), wrap(async (req, res) => {
    await notices.markRead(req.user.id, req.params.id);
    res.status(204).end();
  }));

  const external = Router();
  external.get('/books/:isbn', required, wrap(async (req, res) => res.json(await lookupIsbn(req.params.isbn))));
  return { favorites, notifications, preferences, external };
}
