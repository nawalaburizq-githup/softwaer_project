import { AppError } from '../errors/AppError.js';

export const notFoundHandler = (req, _res, next) => next(new AppError(404, 'ROUTE_NOT_FOUND', 'المسار غير موجود'));

/**
 * Centralized error handling: the only place where errors become HTTP responses.
 * Shape: { status, code, message, details? }
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ status: err.status, code: err.code, message: err.message, details: err.details });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ status: 400, code: 'INVALID_JSON', message: 'صيغة JSON غير صحيحة' });
  }
  // PostgreSQL constraint violations (safety net for races the services cannot see)
  if (err?.code === '23505') return res.status(409).json({ status: 409, code: 'DUPLICATE', message: 'البيانات مكررة' });
  if (err?.code === '23503' || err?.code === '23514')
    return res.status(409).json({ status: 409, code: 'CONSTRAINT_VIOLATION', message: 'البيانات تتعارض مع قيود النظام' });

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  res.status(500).json({ status: 500, code: 'INTERNAL_ERROR', message: 'حدث خطأ غير متوقع' });
}
