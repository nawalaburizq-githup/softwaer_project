import jwt from 'jsonwebtoken';
import { HttpError } from '../utils.js';

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return s;
};

export const signToken = (user) => jwt.sign({ role: user.role }, secret(), { subject: String(user.id), expiresIn: '24h' });

/** Reads "Authorization: Bearer <jwt>"; invalid tokens are treated as anonymous. */
export function attachUser(req, _res, next) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) {
    try {
      const p = jwt.verify(h.slice(7), secret());
      req.user = { id: Number(p.sub), role: p.role };
    } catch { /* anonymous */ }
  }
  next();
}

export const required = (req, _res, next) => (req.user ? next() : next(new HttpError(401, 'يجب تسجيل الدخول')));

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'يجب تسجيل الدخول'));
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'ليست لديك صلاحية'));
  next();
};

export const isStaff = (u) => u && (u.role === 'ADMIN' || u.role === 'MODERATOR');
