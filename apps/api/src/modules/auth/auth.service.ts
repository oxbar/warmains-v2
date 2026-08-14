import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http-error.js';
import { User, type UserDocument } from './user.model.js';
import { createRefreshToken, hashRefreshToken, signAccessToken } from './tokens.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

export interface AuthResult {
  user: { id: string; username: string; displayName: string; email: string; roles: string[] };
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

const toPublicUser = (user: UserDocument): AuthResult['user'] => ({
  id: user.id,
  username: user.username,
  displayName: user.displayName,
  email: user.email,
  roles: Array.from(user.roles, String),
});

const refreshExpiry = () => new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

async function issueSession(user: UserDocument, userAgent?: string): Promise<AuthResult> {
  const refreshToken = createRefreshToken();
  const expiresAt = refreshExpiry();

  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        sessions: {
          $each: [{ tokenHash: hashRefreshToken(refreshToken), expiresAt, userAgent }],
          $slice: -10, // keep the 10 most recent devices
        },
      },
    },
  );

  const accessToken = await signAccessToken({ sub: user.id, username: user.username, roles: user.roles });
  return { user: toPublicUser(user), accessToken, refreshToken, refreshExpiresAt: expiresAt };
}

export async function register(input: RegisterInput, userAgent?: string): Promise<AuthResult> {
  const existing = await User.findOne({ $or: [{ username: input.username }, { email: input.email }] }).lean();
  if (existing) {
    throw HttpError.conflict(
      existing.username === input.username ? 'Username is already taken' : 'Email is already registered',
    );
  }

  const user = (await User.create(input)) as UserDocument;
  return issueSession(user, userAgent);
}

export async function login(input: LoginInput, userAgent?: string): Promise<AuthResult> {
  const user = (await User.findOne({ username: input.username }).select('+password')) as UserDocument | null;
  if (!user || !(await user.verifyPassword(input.password))) {
    throw HttpError.unauthorized('Invalid username or password');
  }
  return issueSession(user, userAgent);
}

/** Refresh-token rotation: the presented token is invalidated as it is exchanged. */
export async function refresh(token: string, userAgent?: string): Promise<AuthResult> {
  const tokenHash = hashRefreshToken(token);
  const user = (await User.findOne({
    'sessions.tokenHash': tokenHash,
    'sessions.expiresAt': { $gt: new Date() },
  }).select('+sessions')) as UserDocument | null;

  if (!user) throw HttpError.unauthorized('Session expired, please sign in again');

  await User.updateOne({ _id: user._id }, { $pull: { sessions: { tokenHash } } });
  return issueSession(user, userAgent);
}

export async function logout(token?: string): Promise<void> {
  if (!token) return;
  await User.updateOne(
    { 'sessions.tokenHash': hashRefreshToken(token) },
    { $pull: { sessions: { tokenHash: hashRefreshToken(token) } } },
  );
}

export async function me(userId: string) {
  const user = (await User.findById(userId)) as UserDocument | null;
  if (!user) throw HttpError.notFound('User not found');
  return toPublicUser(user);
}
