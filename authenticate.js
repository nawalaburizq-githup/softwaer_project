import { UnauthorizedError } from '../errors/AppError.js';

/**
 * Authentication middleware factory (the token service is injected).
 *  required: 401 without a valid "Authorization: Bearer <jwt>"
 *  optional: anonymous allowed, req.user is filled when a valid token is present
 */
export function createAuthenticate({ tokenService }) {
  const read = (req) => {
    const h = req.headers.authorization;
    return h?.startsWith('Bearer ') ? h.slice(7) : null;
  };
  return {
    required(req, _res, next) {
      const token = read(req);
      if (!token) return next(new UnauthorizedError());
      try { req.user = tokenService.verify(token); next(); } catch (e) { next(e); }
    },
    optional(req, _res, next) {
      const token = read(req);
      if (token) { try { req.user = tokenService.verify(token); } catch { /* treated as anonymous */ } }
      next();
    },
  };
}
