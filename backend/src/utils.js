import { AppError } from './errors/AppError.js';

import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, 'بيانات غير صالحة', r.error.flatten().fieldErrors);
  return r.data;
}

const toCamelKey = (k) => k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
/** snake_case rows from PostgreSQL -> camelCase objects for the API */
export function camel(o) {
  if (Array.isArray(o)) return o.map(camel);
  if (o && typeof o === 'object' && !(o instanceof Date)) {
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [toCamelKey(k), v]));
  }
  return o;
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError || err instanceof HttpError) return res.status(err.status).json({ message: err.message, details: err.details });
  if (err instanceof ZodError) return res.status(400).json({ message: 'بيانات غير صالحة' });
  if (err.code === '23505') return res.status(409).json({ message: 'البيانات مكررة' });
  if (err.code === '23514' || err.code === '23503') return res.status(409).json({ message: 'البيانات تتعارض مع قيود النظام' });
  if (err.code === 'LIMIT_FILE_SIZE' || err.type === 'entity.too.large') return res.status(413).json({ message: 'حجم البيانات كبير جداً' });
  if (err.name === 'MulterError' || err.type === 'entity.parse.failed' || ['22003','22001','22P02','22008'].includes(err.code)) {
    return res.status(400).json({ message: 'صيغة البيانات غير صالحة' });
  }
  console.error('Request failed', req.method, err.code ?? err.name);
  res.status(500).json({ message: 'حدث خطأ غير متوقع' });
}
