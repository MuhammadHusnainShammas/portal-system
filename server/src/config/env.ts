import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

const cwdEnvPath = path.resolve(process.cwd(), '.env');
const moduleEnvPath = path.resolve(__dirname, '../../.env');
const resolvedEnvPath = fs.existsSync(cwdEnvPath) ? cwdEnvPath : moduleEnvPath;

dotenv.config({ path: resolvedEnvPath });

const PLACEHOLDER_SECRETS = new Set([
  'default_jwt_access_secret_change_in_production',
  'default_jwt_refresh_secret_change_in_production',
  'your_super_secret_access_jwt_key_here_change_in_production!',
  'your_super_secret_refresh_jwt_key_here_change_in_production!',
  'replace_with_64_char_hex_aes_256_key',
]);

const isValid32ByteKey = (rawKey: string): boolean => {
  const trimmed = rawKey.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return true;
  try {
    return Buffer.from(trimmed, 'base64').length === 32;
  } catch {
    return false;
  }
};

const envSchema = z
  .object({
    PORT: z.string().default('5000').transform((val) => parseInt(val, 10)),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    API_PREFIX: z.string().default('/api/v1'),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    CLIENT_URL: z.string().optional(),
    MONGODB_URI: z.string().default('mongodb://localhost:27017/smartuni_dev'),
    JWT_ACCESS_SECRET: z.string().default('default_jwt_access_secret_change_in_production'),
    JWT_ACCESS_EXPIRY: z.string().default('15m'),
    JWT_REFRESH_SECRET: z.string().default('default_jwt_refresh_secret_change_in_production'),
    JWT_REFRESH_EXPIRY: z.string().default('7d'),
    CHAT_ENCRYPTION_KEY: z.string().optional(),
    AI_PROVIDER: z.enum(['gemini', 'openai', 'mock']).default('mock'),
    GEMINI_API_KEY: z.string().optional(),
    STORAGE_DRIVER: z.enum(['local', 'cloudinary']).default('local'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.string().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.CHAT_ENCRYPTION_KEY && !isValid32ByteKey(data.CHAT_ENCRYPTION_KEY)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CHAT_ENCRYPTION_KEY'],
        message: 'CHAT_ENCRYPTION_KEY must be a valid 32-byte hex (64 chars) or base64 key.',
      });
    }

    if (data.NODE_ENV === 'production') {
      if (
        !data.JWT_ACCESS_SECRET ||
        data.JWT_ACCESS_SECRET.trim().length < 32 ||
        PLACEHOLDER_SECRETS.has(data.JWT_ACCESS_SECRET.trim())
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message:
            'Production requires a strong non-default JWT_ACCESS_SECRET (at least 32 characters).',
        });
      }

      if (
        !data.JWT_REFRESH_SECRET ||
        data.JWT_REFRESH_SECRET.trim().length < 32 ||
        PLACEHOLDER_SECRETS.has(data.JWT_REFRESH_SECRET.trim())
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message:
            'Production requires a strong non-default JWT_REFRESH_SECRET (at least 32 characters).',
        });
      }

      if (!data.CHAT_ENCRYPTION_KEY || !isValid32ByteKey(data.CHAT_ENCRYPTION_KEY)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CHAT_ENCRYPTION_KEY'],
          message: 'Production requires a valid 32-byte CHAT_ENCRYPTION_KEY.',
        });
      }
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid server environment configuration:', parsedEnv.error.format());
  process.exit(1);
}

export const ENV = parsedEnv.data;
