
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { wrap, HttpError } from '../utils.js';

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return s;
};

export const signToken = (user) => jwt.sign({ role: user.role }, secret(), { subject: String(user.id), expiresIn: '24h' });

// Reload role and status so a disabled account cannot keep using a previous session.
export const attachUser = wrap(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();
  let token;
  try {
    token = jwt.verify(header.slice(7), secret(), { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'انتهت الجلسة أو بياناتها غير صالحة');
  }
  const { rows: [user] } = await pool.query('SELECT id, role, is_active FROM users WHERE id=$1', [token.sub]);
  if (!user?.is_active) throw new HttpError(403, 'الحساب غير متاح');
  req.user = user;
  next();
});

export const required = (req, _res, next) => (req.user ? next() : next(new HttpError(401, 'يجب تسجيل الدخول')));

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'يجب تسجيل الدخول'));
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'ليست لديك صلاحية'));
  next();
};

export const isStaff = (u) => u && (u.role === 'ADMIN' || u.role === 'MODERATOR');
