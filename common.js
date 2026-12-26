import { z } from 'zod';

/** "" or missing -> undefined, so optional query params behave. */
export const optionalInt = z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.number().int().positive().optional());
export const optionalText = z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().trim().max(150).optional());
export const idParams = z.object({ id: z.coerce.number().int().positive() });
