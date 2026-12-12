import { describe, expect, it, vi } from 'vitest';

import { createTokenSource, SignInNeededError, TOKEN_ENDPOINT, type Tokens } from './tokens';

function source(initial: Tokens | null, response?: () => Response) {
  let stored = initial;
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(response ? response() : new Response('{}')));
  const getToken = createTokenSource({
    clientId: 'client',
    load: () => Promise.resolve(stored),
    save: (tokens) => {
      stored = tokens;
      return Promise.resolve();
    },
    fetch,
    now: () => 1_000_000,
  });
  return { getToken, fetch, stored: () => stored };
}

describe('token source', () => {
  it('asks for sign-in when there are no tokens', async () => {
    await expect(source(null).getToken()).rejects.toBeInstanceOf(SignInNeededError);
  });

  it('returns a token that is still fresh', async () => {
    const { getToken, fetch } = source({ accessToken: 'a', expiresAt: 5_000_000 });
    await expect(getToken()).resolves.toBe('a');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks for sign-in when an expired token cannot be refreshed', async () => {
    await expect(source({ accessToken: 'a', expiresAt: 0 }).getToken()).rejects.toBeInstanceOf(SignInNeededError);
  });

  it('refreshes an expiring token once, even for two callers', async () => {
    const { getToken, fetch, stored } = source(
      { accessToken: 'old', expiresAt: 1_030_000, refreshToken: 'r', email: 'x@example.com' },
      () => new Response(JSON.stringify({ access_token: 'new', expires_in: 3600 })),
    );
    const [one, two] = await Promise.all([getToken(), getToken()]);
    expect([one, two]).toEqual(['new', 'new']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]?.[0]).toBe(TOKEN_ENDPOINT);
    expect(String(fetch.mock.calls[0]?.[1]?.body)).toContain('grant_type=refresh_token');
    expect(stored()).toEqual({ accessToken: 'new', expiresAt: 4_600_000, refreshToken: 'r', email: 'x@example.com' });
  });

  it('keeps a new refresh token when Google sends one', async () => {
    const { getToken, stored } = source(
      { accessToken: 'old', expiresAt: 0, refreshToken: 'r' },
      () => new Response(JSON.stringify({ access_token: 'new', expires_in: 60, refresh_token: 'r2' })),
    );
    await getToken();
    expect(stored()?.refreshToken).toBe('r2');
  });

  it('forgets revoked tokens and asks for sign-in', async () => {
    const { getToken, stored } = source({ accessToken: 'old', expiresAt: 0, refreshToken: 'r' }, () => new Response('{}', { status: 400 }));
    await expect(getToken()).rejects.toBeInstanceOf(SignInNeededError);
    expect(stored()).toBeNull();
  });

  it('keeps tokens through a temporary failure', async () => {
    const { getToken, stored } = source({ accessToken: 'old', expiresAt: 0, refreshToken: 'r' }, () => new Response('{}', { status: 503 }));
    await expect(getToken()).rejects.toThrow('503');
    expect(stored()?.refreshToken).toBe('r');
  });
});
