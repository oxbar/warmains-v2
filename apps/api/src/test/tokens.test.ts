import { beforeAll, describe, expect, it } from 'vitest';

process.env['JWT_SECRET'] ??= 'test-secret-value-1234567890abcd';

/**
 * Regression guard: Mongoose document arrays are not structured-cloneable, and
 * jose clones the payload while signing. Passing `user.roles` straight through
 * produced a DataCloneError and a 500 on register/login.
 */
describe('signAccessToken', () => {
  let signAccessToken: typeof import('../modules/auth/tokens.js').signAccessToken;
  let verifyAccessToken: typeof import('../modules/auth/tokens.js').verifyAccessToken;
  let User: typeof import('../modules/auth/user.model.js').User;

  beforeAll(async () => {
    ({ signAccessToken, verifyAccessToken } = await import('../modules/auth/tokens.js'));
    ({ User } = await import('../modules/auth/user.model.js'));
  });

  it('signs a token for a freshly built user document', async () => {
    const user = new User({
      username: 'arthas',
      displayName: 'Arthas',
      email: 'arthas@example.com',
      password: 'frostmourne1',
    });

    // The value that used to break signing.
    expect(() => structuredClone({ roles: user.roles })).toThrow();

    const token = await signAccessToken({
      sub: String(user._id),
      username: user.username,
      roles: user.roles,
    });

    const claims = await verifyAccessToken(token);
    expect(claims.username).toBe('arthas');
    expect(claims.roles).toEqual(['user']);
    expect(claims.sub).toBe(String(user._id));
  });

  it('rejects a tampered or unsigned token', async () => {
    await expect(verifyAccessToken('not.a.token')).rejects.toThrow();
  });
});
