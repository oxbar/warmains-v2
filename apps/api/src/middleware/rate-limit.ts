import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const apiLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'too_many_requests', message: 'Too many requests, slow down.' } },
});

/** Stricter bucket for credential endpoints. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.isProduction ? 20 : 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: { code: 'too_many_requests', message: 'Too many attempts, try again later.' } },
});
