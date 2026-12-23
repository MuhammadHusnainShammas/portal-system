import { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { ENV } from '../config/env.js';
import { ApiResponse } from '../utils/apiResponse.js';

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
      // Allow requests with no origin (e.g. mobile apps or curl) or matching allowed origins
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
  });

  // Rate Limiting (200 requests per 15 minutes window per IP)
  const rateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req: Request, res: Response) => {
      ApiResponse.error(
        res,
        'Too many requests from this IP, please try again after 15 minutes.',
        429,
        undefined,
        'RATE_LIMIT_EXCEEDED'
      );
    },
  });

  return { corsMiddleware, helmetMiddleware, rateLimiter };
};
