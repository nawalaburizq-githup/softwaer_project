/**
 * Application errors. Services throw these; the centralized error handler
 * (middleware/errorHandler.js) is the ONLY place that turns them into HTTP responses.
 */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export class BadRequestError extends AppError { constructor(message, code = 'BAD_REQUEST', details) { super(400, code, message, details); } }
export class ValidationError extends AppError { constructor(details, message = 'بيانات غير صالحة') { super(400, 'VALIDATION_ERROR', message, details); } }
export class UnauthorizedError extends AppError { constructor(message = 'يجب تسجيل الدخول', code = 'UNAUTHORIZED') { super(401, code, message); } }
export class ForbiddenError extends AppError { constructor(message = 'ليست لديك صلاحية', code = 'FORBIDDEN') { super(403, code, message); } }
export class NotFoundError extends AppError { constructor(message = 'غير موجود', code = 'NOT_FOUND') { super(404, code, message); } }
export class ConflictError extends AppError { constructor(message, code = 'CONFLICT') { super(409, code, message); } }
