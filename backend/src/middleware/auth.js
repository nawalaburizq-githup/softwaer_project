import { wrap, HttpError } from '../utils.js';
export { authorize as requireRole } from './authorize.js';

// Refresh permissions on every request, even when the token is still valid.
export const createAuthenticate = (tokenService, users) => wrap(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();
  const token = tokenService.verify(header.slice(7));
  const user = await users.findById(token.id);
  if (!user?.isActive) throw new HttpError(403, 'الحساب غير متاح');
  req.user = { id: user.id, role: user.role, is_active: user.isActive };
  next();
});

export const required = (req, _res, next) => (req.user ? next() : next(new HttpError(401, 'يجب تسجيل الدخول')));

export const isStaff = (u) => u && (u.role === 'ADMIN' || u.role === 'MODERATOR');
