import { z } from 'zod';

const id = z.number().int().positive().safe();
const queryId = z.coerce.number().int().positive().safe().optional();
const page = z.coerce.number().int().min(0).max(100000).default(0);
export const courseFilters = z.object({ universityId: queryId, majorId: queryId });
export const notificationQuery = z.object({ page, size: z.coerce.number().int().min(1).max(50).default(20) });
export const supportQuery = z.object({ page });
export const documentId = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i) });

export const messageSchema = z.object({
  to: z.enum(['admin', 'mod']),
  kind: z.string().trim().min(1).max(80),
  ref: z.string().trim().max(80).optional(),
  text: z.string().trim().min(10).max(400),
}).strict();

export const preferencesSchema = z.object({
  preferredMajorId: id.nullish(),
  preferredUniversityId: id.nullish(),
  preferredCity: z.string().max(100).nullish(),
  emailNotifications: z.boolean().nullish(),
  categoryIds: z.array(id).nullish(),
});

export const resolveSchema = z.object({ reply: z.string().trim().min(1).max(1000).optional() }).strict().default({});
