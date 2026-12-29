import { z } from 'zod';

export const orderSchema = z.object({
  productId: z.number().int().positive().safe(),
  orderType: z.enum(['BORROW', 'EXCHANGE']),
  exchangeOfferText: z.string().trim().min(1).max(150).nullish(),
  borrowStart: z.string().date().nullish(),
  borrowEnd: z.string().date().nullish(),
  note: z.string().max(1000).nullish(),
}).strict().refine(d => d.orderType === 'EXCHANGE'
  ? d.exchangeOfferText && !d.borrowStart && !d.borrowEnd
  : !d.exchangeOfferText && (!d.borrowEnd || (d.borrowStart && d.borrowStart <= d.borrowEnd)),
  { message: 'تحقق من عرض التبادل أو تواريخ الاستعارة', path: ['orderType'] });

export const statusSchema = z.object({ status: z.enum(['ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED', 'RETURNED']) });
