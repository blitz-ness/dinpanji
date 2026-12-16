import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Text } from 'react-native';

import { checkResult, isNewer, type AvailableUpdate } from '@/core/update/update';
import { useToday } from '@/store/hooks';
import { Button, Card, Toggle } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

import { checkNow, foundUpdate, installed, isCheckOn, setCheckOn } from './updateCheck';

type Status = 'idle' | 'checking' | ReturnType<typeof checkResult>;

/** On Android: the daily check's switch, and a button that checks right away, even when the switch is off. */
export function UpdateSettings() {
  const { t } = useTranslation();
  const colors = useColors();
  const today = useToday();
  const [on, setOn] = useState(isCheckOn);
  const [update, setUpdate] = useState<AvailableUpdate | null>(foundUpdate);
  const [status, setStatus] = useState<Status>(() => (update && isNewer(update, installed()) ? 'ready' : 'idle'));
  if (Platform.OS !== 'android') return null;

  const check = async () => {
    setStatus('checking');
    const found = await checkNow(today);
    if (found) setUpdate(found);
    setStatus(checkResult(found, installed()));
  };

  return (
    <Card>
      <Toggle
        label={t('settings.updates')}
        hint={t('settings.updatesHint')}
        value={on}
        onChange={(next) => {
          setCheckOn(next);
          setOn(next);
        }}
      />
      {status === 'idle' ? null : (
        <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.text }]}>
          {status === 'ready' ? t('update.title', { version: update?.version }) : t(`update.${status}`)}
        </Text>
      )}
      {status === 'ready' && update ? (
        <Button kind="primary" label={t('update.download')} onPress={() => void Linking.openURL(update.url)} />
      ) : null}
      <Button label={t('update.checkNow')} disabled={status === 'checking'} onPress={() => void check()} />
    </Card>
  );
}
