/** Google sign-in tokens, kept on the device only and refreshed before they run out. */
export interface Tokens {
  accessToken: string;
  /** Milliseconds since 1970 when the access token stops working. */
  expiresAt: number;
  /** Phones get one and can stay signed in; the web does not. */
  refreshToken?: string;
  email?: string;
}

export const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
/** Refresh a minute early so a token never expires halfway through a round. */
export const REFRESH_MARGIN_MS = 60_000;

export class SignInNeededError extends Error {
  constructor() {
    super('Google sign-in needed');
    this.name = 'SignInNeededError';
  }
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

interface Options {
  clientId: string;
  load: () => Promise<Tokens | null>;
  save: (tokens: Tokens | null) => Promise<void>;
  fetch?: Fetch;
  now?: () => number;
}

/** Hands out a working access token, refreshing it with the refresh token when it is about to expire. */
export function createTokenSource({ clientId, load, save, fetch: fetchFn = globalThis.fetch.bind(globalThis), now = Date.now }: Options) {
  let refreshing: Promise<string> | undefined;

  async function refresh(tokens: Tokens): Promise<string> {
    if (!tokens.refreshToken) throw new SignInNeededError();
    const response = await fetchFn(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: tokens.refreshToken, client_id: clientId }).toString(),
    });
    if (response.status === 400 || response.status === 401) {
      // The person revoked access or the token went stale: forget it and ask them to connect again.
      await save(null);
      throw new SignInNeededError();
    }
    if (!response.ok) throw new Error(`Token refresh failed: ${response.status}`);
    const body = (await response.json()) as { access_token: string; expires_in: number; refresh_token?: string };
    const next: Tokens = {
      ...tokens,
      accessToken: body.access_token,
      expiresAt: now() + body.expires_in * 1000,
      refreshToken: body.refresh_token ?? tokens.refreshToken,
    };
    await save(next);
    return next.accessToken;
  }

  return async function getToken(): Promise<string> {
    const tokens = await load();
    if (!tokens) throw new SignInNeededError();
    if (tokens.expiresAt - REFRESH_MARGIN_MS > now()) return tokens.accessToken;
    refreshing ??= refresh(tokens).finally(() => {
      refreshing = undefined;
    });
    return refreshing;
  };
}
