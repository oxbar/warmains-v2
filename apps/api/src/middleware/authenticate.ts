import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/http-error.js';
import { verifyAccessToken, type AccessTokenClaims } from '../modules/auth/tokens.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: AccessTokenClaims;
  }
}

const readBearer = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
};

/** Hard gate: 401 when no valid access token is present. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = readBearer(req);
  if (!token) return next(HttpError.unauthorized());
  try {
    req.user = await verifyAccessToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

/** Soft gate: attaches the user when a token is present, never rejects. */
export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction) {
  const token = readBearer(req);
  if (!token) return next();
  try {
    req.user = await verifyAccessToken(token);
  } catch {
    /* anonymous request */
  }
  return next();
}
