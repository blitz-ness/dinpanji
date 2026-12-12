import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { useSync } from '@/store/SyncProvider';
import { Button, Card, Field } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

const MIN_LENGTH = 8;

/** The optional passphrase that encrypts this device's sync files in Drive. */
export function EncryptionSettings({ encrypted, locked }: { encrypted: boolean; locked: number }) {
  const { t } = useTranslation();
  const colors = useColors();
  const { setPassphrase, stopEncrypting } = useSync();
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const body = [type.body, { color: colors.text }];
  const muted = [type.caption, { color: colors.textMuted }];

  // A device joining encrypted files only needs to type the passphrase once.
  const joining = !encrypted && locked > 0;
  const tooShort = first.length < MIN_LENGTH;
  const mismatch = !joining && second !== first;

  async function submit() {
    setBusy(true);
    setError(undefined);
    const result = await setPassphrase(first);
    setBusy(false);
    if (result === 'ok') {
      setOpen(false);
      setFirst('');
      setSecond('');
    } else {
      setError(result === 'wrong' ? t('encryption.wrong') : t('encryption.failed'));
    }
  }

  if (encrypted) {
    return (
      <Card>
        <Text style={body}>{t('encryption.on')}</Text>
        {locked > 0 ? (
          <Text style={[type.body, { color: colors.danger }]}>{t('encryption.otherPassphrase', { count: locked })}</Text>
        ) : null}
        <Button
          kind="quiet"
          label={t('encryption.stop')}
          onPress={() =>
            void confirm(t('encryption.stopTitle'), t('encryption.stopBody'), t('encryption.stop'), t('common.cancel')).then((yes) => {
              if (yes) void stopEncrypting();
            })
          }
        />
      </Card>
    );
  }

  return (
    <Card>
      <Text style={joining ? [type.body, { color: colors.danger }] : body}>
        {joining ? t('encryption.locked', { count: locked }) : t('encryption.offBody')}
      </Text>
      {open || joining ? (
        <View style={{ gap: space.md }}>
          <Field
            label={t('encryption.passphrase')}
            hint={joining ? undefined : t('encryption.hint', { n: MIN_LENGTH })}
            value={first}
            onChangeText={setFirst}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            editable={!busy}
            error={error}
          />
          {joining ? null : (
            <Field
              label={t('encryption.repeat')}
              value={second}
              onChangeText={setSecond}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              editable={!busy}
              error={second && mismatch ? t('encryption.mismatch') : undefined}
            />
          )}
          {joining ? null : <Text style={[type.caption, { color: colors.danger }]}>{t('encryption.warning')}</Text>}
          {busy ? (
            <View
              accessibilityLiveRegion="polite"
              style={{
                flexDirection: 'row',
                gap: space.sm,
                alignItems: 'center',
              }}
            >
              <ActivityIndicator color={colors.accent} />
              <Text style={muted}>{t('encryption.working')}</Text>
            </View>
          ) : null}
          <Button
            kind="primary"
            label={joining ? t('encryption.unlock') : t('encryption.turnOn')}
            onPress={() => void submit()}
            disabled={busy || tooShort || mismatch}
          />
          {joining ? null : <Button kind="quiet" label={t('common.cancel')} onPress={() => setOpen(false)} disabled={busy} />}
        </View>
      ) : (
        <Button label={t('encryption.start')} onPress={() => setOpen(true)} />
      )}
      <Text style={muted}>{t('encryption.explain')}</Text>
    </Card>
  );
}
