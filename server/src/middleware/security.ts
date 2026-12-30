import { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { ENV } from '../config/env.js';
import { ApiResponse } from '../utils/apiResponse.js';

interface LimiterOptions {
  windowMs: number;
  max: number;
  message: string;
  code: string;
  keyByUser?: boolean;
}

export const createRateLimiter = ({
  windowMs,
  max,
  message,
  code,
  keyByUser = false,
}: LimiterOptions) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: keyByUser
      ? (req: Request) => req.user?.userId || req.ip || 'anonymous'
      : (req: Request) => req.ip || 'anonymous',
    handler: (_req: Request, res: Response) => {
      ApiResponse.error(res, message, 429, undefined, code);
    },
  });

export const authStrictLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many authentication attempts. Please try again after 15 minutes.',
  code: 'AUTH_RATE_LIMIT_EXCEEDED',
});

export const authRefreshLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many session refresh requests. Please try again shortly.',
  code: 'AUTH_REFRESH_RATE_LIMIT_EXCEEDED',
});

export const aiChatLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyByUser: true,
  message: 'AI assistant message limit reached. Please wait a few minutes before sending more queries.',
  code: 'AI_RATE_LIMIT_EXCEEDED',
});

export const proposalSubmitLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyByUser: true,
  message: 'Too many proposal submission requests. Please wait a few minutes before trying again.',
  code: 'PROPOSAL_RATE_LIMIT_EXCEEDED',
});

export const forumWriteLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyByUser: true,
  message: 'Too many forum posts or replies submitted in a short period. Please slow down.',
  code: 'FORUM_RATE_LIMIT_EXCEEDED',
});

export const materialUploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyByUser: true,
  message: 'Too many course material upload requests. Please try again shortly.',
  code: 'MATERIAL_RATE_LIMIT_EXCEEDED',
});

export const configureSecurityMiddleware = () => {
  // CORS configuration
  const allowedOrigins = new Set(
    [ENV.CLIENT_ORIGIN, ENV.CLIENT_URL]
      .filter((val): val is string => Boolean(val && val.trim()))
      .map((val) => val.trim().replace(/\/+$/, ''))
  );

  const corsMiddleware = cors({
    origin: (origin, callback) => {
      const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
      if (
        !origin ||
        allowedOrigins.has(normalizedOrigin) ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        callback(null, true);
      } else {
        callback(new Error('Cross-Origin Request Blocked by Security Policy'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  // Helmet HTTP security headers
  const helmetMiddleware = helmet({
    contentSecurityPolicy: ENV.NODE_ENV === 'production',
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });

  // Balanced global API rate limit (500 requests / 15 min per IP)
  const rateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 500,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
    code: 'RATE_LIMIT_EXCEEDED',
  });

  return { corsMiddleware, helmetMiddleware, rateLimiter };
};
