import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, Share, Text, View } from 'react-native';

import { useSync } from '@/store/SyncProvider';
import { Button, Card, Field } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { radius, space, type } from '@/ui/tokens';

const MIN_LENGTH = 8;

/** A new recovery key, on screen until the person says it is saved. */
function NewRecoveryKey({ value, onSaved }: { value: string; onSaved: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const [copied, setCopied] = useState(false);
  const keep = async () => {
    if (Platform.OS !== 'web') await Share.share({ message: value }).catch(() => undefined);
    else
      await navigator.clipboard.writeText(value).then(
        () => setCopied(true),
        () => undefined,
      );
  };
  return (
    <Card>
      <Text accessibilityRole="header" style={[type.heading, { color: colors.text }]}>
        {t('encryption.recoveryTitle')}
      </Text>
      <Text style={[type.body, { color: colors.text }]}>{t('encryption.recoveryBody')}</Text>
      <Text
        selectable
        style={[
          type.section,
          { color: colors.text, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: space.lg, textAlign: 'center' },
        ]}
      >
        {value}
      </Text>
      <Button
        label={t(Platform.OS !== 'web' ? 'encryption.recoveryShare' : copied ? 'encryption.recoveryCopied' : 'encryption.recoveryCopy')}
        onPress={() => void keep()}
      />
      <Button kind="primary" label={t('encryption.recoverySaved')} onPress={onSaved} />
    </Card>
  );
}

/** The optional passphrase that encrypts this device's sync files in Drive, and the recovery key behind it. */
export function EncryptionSettings({
  encrypted,
  locked,
  ownLocked,
  plain,
  recovery,
}: {
  encrypted: boolean;
  locked: number;
  ownLocked: boolean;
  plain: number;
  recovery: boolean;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const { setPassphrase, changePassphrase, enterRecoveryKey, makeRecoveryKey, stopEncrypting, startOver } = useSync();
  const [open, setOpen] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [newKey, setNewKey] = useState<string | undefined>(undefined);
  const body = [type.body, { color: colors.text }];
  const warning = [type.body, { color: colors.danger }];
  const muted = [type.caption, { color: colors.textMuted }];

  // Files this device can't open yet only need their passphrase (or recovery key) typed once.
  const joining = locked > 0;
  const tooShort = first.length < MIN_LENGTH;
  const mismatch = !joining && second !== first;

  function clear() {
    setOpen(false);
    setForgot(false);
    setFirst('');
    setSecond('');
    setError(undefined);
  }

  async function submit() {
    setBusy(true);
    setError(undefined);
    const answer = await (joining && forgot ? enterRecoveryKey : encrypted && !joining ? changePassphrase : setPassphrase)(first);
    setBusy(false);
    if (answer.result === 'ok') {
      clear();
      setNewKey(answer.recoveryKey);
    } else {
      setError(
        t(
          answer.result === 'error'
            ? 'encryption.failed'
            : answer.result === 'same'
              ? 'encryption.same'
              : forgot
                ? 'encryption.recoveryWrong'
                : 'encryption.wrong',
        ),
      );
    }
  }

  async function remake() {
    setBusy(true);
    setError(undefined);
    const key = await makeRecoveryKey();
    setBusy(false);
    if (key) setNewKey(key);
    else setError(t('encryption.recoveryFailed'));
  }

  const stop = () =>
    void confirm(t('encryption.stopTitle'), t('encryption.stopBody'), t('encryption.stop'), t('common.cancel')).then((yes) => {
      if (yes) void stopEncrypting().catch(() => setError(t('encryption.stopFailed')));
    });

  const lost = () =>
    void confirm(t('encryption.lostTitle'), t('encryption.lostBody'), t('encryption.lostYes'), t('common.cancel')).then((yes) => {
      if (yes) startOver();
    });

  if (newKey) return <NewRecoveryKey value={newKey} onSaved={() => setNewKey(undefined)} />;

  const form = (
    <View style={{ gap: space.md }}>
      <Field
        key={forgot ? 'recovery' : 'passphrase'}
        label={t(forgot ? 'encryption.recoveryKey' : 'encryption.passphrase')}
        hint={
          forgot
            ? t('encryption.recoveryHint')
            : [joining ? '' : t('encryption.hint', { n: f.number(MIN_LENGTH) }), t('encryption.explain')].filter(Boolean).join('\n\n')
        }
        value={first}
        onChangeText={setFirst}
        secureTextEntry={!forgot}
        autoCapitalize={forgot ? 'characters' : 'none'}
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
      {joining ? null : <Text style={muted}>{t('encryption.warning')}</Text>}
      {busy ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <ActivityIndicator color={colors.accent} />
          <Text style={muted}>{t('encryption.working')}</Text>
        </View>
      ) : null}
      <Button
        kind="primary"
        label={t(joining ? 'encryption.unlock' : encrypted ? 'encryption.change' : 'encryption.turnOn')}
        onPress={() => void submit()}
        disabled={busy || tooShort || mismatch}
      />
      {joining ? (
        <Button
          kind="quiet"
          label={t(forgot ? 'encryption.usePassphrase' : 'encryption.useRecovery')}
          onPress={() => {
            setFirst('');
            setError(undefined);
            setForgot(!forgot);
          }}
          disabled={busy}
        />
      ) : (
        <Button kind="quiet" label={t('common.cancel')} onPress={clear} disabled={busy} />
      )}
      {ownLocked ? <Button kind="quiet" label={t('encryption.lost')} onPress={lost} disabled={busy} /> : null}
    </View>
  );

  if (encrypted) {
    return (
      <Card>
        <Text style={body}>{t('encryption.on')}</Text>
        {joining ? (
          <>
            <Text style={warning}>
              {ownLocked ? t('encryption.ownLocked') : t('encryption.otherPassphrase', { count: locked, n: f.number(locked) })}
            </Text>
            {form}
          </>
        ) : open ? (
          form
        ) : (
          <>
            {plain > 0 ? <Text style={muted}>{t('encryption.othersPlain', { count: plain, n: f.number(plain) })}</Text> : null}
            <Text style={muted}>{t(recovery ? 'encryption.recoveryHave' : 'encryption.recoveryNone')}</Text>
            <Button label={t('encryption.change')} onPress={() => setOpen(true)} disabled={busy} />
            <Button
              label={t(recovery ? 'encryption.recoveryNew' : 'encryption.recoveryMake')}
              onPress={() => void remake()}
              disabled={busy}
            />
            {error ? (
              <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.danger }]}>
                {error}
              </Text>
            ) : null}
          </>
        )}
        <Button kind="danger" label={t('encryption.stop')} onPress={stop} disabled={busy} />
      </Card>
    );
  }

  return (
    <Card>
      <Text style={joining ? warning : body}>
        {ownLocked
          ? t('encryption.ownLocked')
          : joining
            ? t('encryption.locked', { count: locked, n: f.number(locked) })
            : t('encryption.offBody')}
      </Text>
      {open || joining ? form : <Button label={t('encryption.start')} onPress={() => setOpen(true)} />}
    </Card>
  );
}
