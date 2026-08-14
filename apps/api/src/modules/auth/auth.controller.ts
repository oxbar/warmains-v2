import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { asyncHandler } from '../../lib/async-handler.js';
import { HttpError } from '../../lib/http-error.js';
import * as authService from './auth.service.js';
import type { AuthResult } from './auth.service.js';

export const REFRESH_COOKIE = 'warmains_rt';

const cookieOptions = (expires: Date): CookieOptions => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'strict' : 'lax',
  path: '/api/v1/auth',
  expires,
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
});

const sendAuth = (res: Response, result: AuthResult, status = 200) => {
  res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOptions(result.refreshExpiresAt));
  res.status(status).json({ user: result.user, accessToken: result.accessToken });
};

export const registerHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body, req.get('user-agent'));
  sendAuth(res, result, 201);
});

export const loginHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body, req.get('user-agent'));
  sendAuth(res, result);
});

export const refreshHandler = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw HttpError.unauthorized('No active session');
  const result = await authService.refresh(token, req.get('user-agent'));
  sendAuth(res, result);
});

export const logoutHandler = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
  res.status(204).send();
});

export const meHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ user: await authService.me(req.user!.sub) });
});
