import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';

/** Authorization: role check performed on the server (use after authenticate.required). */
export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new UnauthorizedError());
  if (!roles.includes(req.user.role)) return next(new ForbiddenError());
  next();
};
