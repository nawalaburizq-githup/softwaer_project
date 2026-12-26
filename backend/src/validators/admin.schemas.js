import { z } from 'zod';

export const reportSchema = z.object({
  productId: z.number().int().positive().safe(),
  reason: z.enum(['SPAM', 'INAPPROPRIATE', 'FAKE', 'OTHER']),
  details: z.string().max(1000).nullish(),
});
export const reviewSchema = z.object({ status: z.enum(['REVIEWED', 'DISMISSED', 'ACTION_TAKEN']), hideProduct: z.boolean().optional() });
export const reportQuery = z.object({
  status: z.string().toUpperCase().pipe(z.enum(['PENDING','REVIEWED','DISMISSED','ACTION_TAKEN'])).default('PENDING'),
});
export const userSchema = z.object({ role: z.enum(['STUDENT', 'MODERATOR', 'ADMIN']).nullish(), active: z.boolean().nullish() });
