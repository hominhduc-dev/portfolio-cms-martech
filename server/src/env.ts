import { z } from "zod";
import "dotenv/config";

const optionalBoolean = z
  .string()
  .optional()
  .transform((value) => {
    const v = value?.trim().toLowerCase();
    if (!v) return undefined;
    return v === "true" || v === "1" || v === "yes";
  });

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  // Comma-separated origins allowed to call the API from a browser. Empty means
  // same-origin only in production and any origin in development.
  CORS_ORIGIN: z.string().default(""),
  // Express "trust proxy" setting, so req.ip is the client's address behind a
  // reverse proxy: a hop count ("1"), "loopback", or a list of proxy IPs.
  TRUST_PROXY: z.string().optional(),
  // Send the session cookie with the Secure flag. Defaults to true in production.
  COOKIE_SECURE: optionalBoolean,
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_KEY: z.string().optional(),
  SUPABASE_BUCKET: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_TO: z.string().optional(),
  SITE_URL: z.string().optional(),
});

export const env = envSchema.parse(process.env);

export const isEmailConfigured =
  !!env.SMTP_HOST && !!env.SMTP_PORT && !!env.SMTP_USER && !!env.SMTP_PASS && !!env.EMAIL_TO && !!env.EMAIL_FROM;
