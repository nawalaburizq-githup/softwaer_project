import { z } from 'zod';

// Keep legacy phone numbers private. Only numbers entered for WhatsApp are tagged.
// "wa:" plus an international number fits users.phone VARCHAR(20).
export const internationalPhone = z.string().trim().max(32)
  .transform(value => value.replace(/[ ()-]/g, '').replace(/^00/, '+'))
  .pipe(z.string().regex(/^\+[1-9][0-9]{7,14}$/, 'أدخل الرقم مع مفتاح الدولة'));
export const encodeWhatsApp = phone => phone ? 'wa:' + phone : null;
export const readWhatsApp = stored => /^wa:\+[1-9][0-9]{7,14}$/.test(stored) ? stored.slice(3) : null;
