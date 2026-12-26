import { ValidationError } from '../errors/AppError.js';

/** Server-side validation with Zod. On success the parsed (coerced, trimmed, defaulted) data replaces the raw input. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[source]);
  if (!r.success) return next(new ValidationError(r.error.flatten().fieldErrors));
  req[source] = r.data;
  next();
};
