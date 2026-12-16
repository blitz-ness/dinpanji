/**
 * Web version of ConnectDrive.tsx. Google's sign-in for browsers is a plain
 * redirect that returns a short-lived token in the address, so this does it
 * directly instead of shipping the native sign-in library to the browser.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { useSync } from '@/store/SyncProvider';
import { DRIVE_SCOPE, googleClientIds } from '@/sync';
import { Button } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

const AUTHORIZE = 'https://accounts.google.com/o/oauth2/v2/auth';
const USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';
const STATE_KEY = 'googleSignInState';

function redirectUri(): string {
  // EXPO_BASE_URL is the sub-path the web app is served from, such as /dinpanji on GitHub Pages.
  return `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/settings`;
}

async function emailFor(accessToken: string): Promise<string | undefined> {
  try {
    const response = await fetch(USERINFO, { headers: { Authorization: `Bearer ${accessToken}` } });
    return ((await response.json()) as { email?: string }).email;
  } catch {
    return undefined;
  }
}

/** Reads a sign-in result from the address once, then clears it from the address bar. */
function takeResult(): { token?: string; expiresIn?: number; error?: boolean } | null {
  if (typeof window === 'undefined' || !window.location.hash.includes('state=')) return null;
  const params = new URLSearchParams(window.location.hash.slice(1));
  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  window.history.replaceState(null, '', window.location.pathname);
  if (!expected || params.get('state') !== expected) return { error: true };
  const token = params.get('access_token') ?? undefined;
  return token ? { token, expiresIn: Number(params.get('expires_in') ?? 3600) } : { error: true };
}

export function ConnectDrive({ again = false }: { again?: boolean }) {
  const { t } = useTranslation();
  const colors = useColors();
  const { connect } = useSync();
  const [result] = useState(takeResult);

  useEffect(() => {
    if (!result?.token) return;
    const token = result.token;
    const expiresAt = Date.now() + (result.expiresIn ?? 3600) * 1000;
    void emailFor(token).then((email) => connect({ accessToken: token, expiresAt, email }));
  }, [result, connect]);

  const signIn = () => {
    const clientId = googleClientIds().web;
    if (!clientId) return;
    const state = crypto.randomUUID();
    sessionStorage.setItem(STATE_KEY, state);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri(),
      response_type: 'token',
      scope: `${DRIVE_SCOPE} openid email profile`,
      state,
      prompt: 'select_account',
      include_granted_scopes: 'true',
    });
    window.location.assign(`${AUTHORIZE}?${params}`);
  };

  return (
    <>
      <Button kind="primary" label={again ? t('sync.signInAgain') : t('sync.connect')} onPress={signIn} />
      {result?.error ? <Text style={[type.caption, { color: colors.danger }]}>{t('sync.connectFailed')}</Text> : null}
    </>
  );
}
