import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

const cwdEnvPath = path.resolve(process.cwd(), '.env');
const moduleEnvPath = path.resolve(__dirname, '../../.env');
const resolvedEnvPath = fs.existsSync(cwdEnvPath) ? cwdEnvPath : moduleEnvPath;

dotenv.config({ path: resolvedEnvPath });

const envSchema = z.object({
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
  AI_PROVIDER: z.enum(['gemini', 'openai', 'mock']).default('mock'),
  GEMINI_API_KEY: z.string().optional(),
  STORAGE_DRIVER: z.enum(['local', 'cloudinary']).default('local'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid server environment configuration:', parsedEnv.error.format());
  process.exit(1);
}

export const ENV = parsedEnv.data;
