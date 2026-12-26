import { z } from 'zod';

const emptyToUndefined = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  POSTGRES_URL: z.string().min(1, 'required'),
  MONGODB_URI: z.string().min(1, 'required'),
  MONGODB_DB: z.string().min(1).default('uniMarket'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('24h'),
  CORS_ORIGINS: emptyToUndefined(z.string()),
  ADMIN_EMAIL: emptyToUndefined(z.string().email()),
  ADMIN_PASSWORD: emptyToUndefined(z.string().min(8)),
});

/** Validates environment variables once, at startup, with readable errors. */
export function loadEnv(source = process.env) {
  const r = envSchema.safeParse(source);
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return r.data;
}
