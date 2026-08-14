import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http-error.js';

const secret = new TextEncoder().encode(env.JWT_SECRET);
const ISSUER = 'warmains-api';

export interface AccessTokenClaims {
  sub: string;
  username: string;
  roles: string[];
}

export async function signAccessToken(claims: AccessTokenClaims): Promise<string> {
  // jose structured-clones the payload, and a Mongoose document array is not
  // cloneable — it must be flattened to plain values before signing.
  return new SignJWT({ username: String(claims.username), roles: Array.from(claims.roles, String) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(env.ACCESS_TOKEN_TTL)
    .sign(secret);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, secret, { issuer: ISSUER });
    return {
      sub: String(payload.sub),
      username: String(payload['username'] ?? ''),
      roles: Array.isArray(payload['roles']) ? (payload['roles'] as string[]) : ['user'],
    };
  } catch {
    throw HttpError.unauthorized('Invalid or expired session');
  }
}

/** Opaque refresh tokens: random value to the client, digest to the database. */
export const createRefreshToken = () => randomBytes(48).toString('base64url');
export const hashRefreshToken = (token: string) => createHash('sha256').update(token).digest('hex');
