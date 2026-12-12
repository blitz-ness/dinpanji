import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { useSync } from '@/store/SyncProvider';
import { DRIVE_SCOPE, googleClientIds } from '@/sync';
import { Button } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

// Lets the sign-in pop-up hand its result back on the web.
WebBrowser.maybeCompleteAuthSession();

const USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';

async function emailFor(accessToken: string): Promise<string | undefined> {
  try {
    const response = await fetch(USERINFO, { headers: { Authorization: `Bearer ${accessToken}` } });
    const body = (await response.json()) as { email?: string };
    return body.email;
  } catch {
    return undefined;
  }
}

/**
 * The Google sign-in button. Only rendered when this build has a client id,
 * because Google's hook throws without one.
 */
export function ConnectDrive({ again = false }: { again?: boolean }) {
  const { t } = useTranslation();
  const colors = useColors();
  const { connect } = useSync();
  const ids = googleClientIds();
  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: ids.android,
    iosClientId: ids.ios,
    webClientId: ids.web,
    scopes: [DRIVE_SCOPE],
    selectAccount: true,
  });

  const failed =
    response?.type === 'error' ||
    (response?.type === 'success' && !response.authentication?.accessToken && !response.params.access_token);

  useEffect(() => {
    if (response?.type !== 'success') return;
    const auth = response.authentication;
    const accessToken = auth?.accessToken ?? response.params.access_token;
    if (!accessToken) return;
    const issuedAt = auth?.issuedAt ? auth.issuedAt * 1000 : Date.now();
    const expiresIn = auth?.expiresIn ?? Number(response.params.expires_in ?? 3600);
    void emailFor(accessToken).then((email) =>
      connect({ accessToken, expiresAt: issuedAt + expiresIn * 1000, refreshToken: auth?.refreshToken, email }),
    );
  }, [response, connect]);

  return (
    <>
      <Button
        kind="primary"
        label={again ? t('sync.signInAgain') : t('sync.connect')}
        disabled={!request}
        onPress={() => {
          void promptAsync();
        }}
      />
      {failed ? <Text style={[type.caption, { color: colors.danger }]}>{t('sync.connectFailed')}</Text> : null}
    </>
  );
}
