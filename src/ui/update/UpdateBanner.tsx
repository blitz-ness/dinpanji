import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Text } from 'react-native';

import { isNewer, updateKey, type AvailableUpdate } from '@/core/update/update';
import { useToday } from '@/store/hooks';
import { Button, Card } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

import { checkNow, dismiss, dismissedKey, foundUpdate, isCheckOn, lastCheckDay } from './updateCheck';

function installed() {
  const build = Number(Application.nativeBuildVersion);
  return { version: Constants.expoConfig?.version ?? '', build: Number.isInteger(build) && build > 0 ? build : null };
}

/**
 * On Android, a card on the Today screen when a newer build is on the
 * releases page. The web app is always the newest version, so it never shows
 * there. The check runs at most once a day and can be turned off in Settings.
 */
export function UpdateBanner() {
  const { t } = useTranslation();
  const colors = useColors();
  const today = useToday();
  const on = Platform.OS === 'android' && isCheckOn();
  const [update, setUpdate] = useState<AvailableUpdate | null>(() => (on ? foundUpdate() : null));
  const [hidden, setHidden] = useState(() => dismissedKey());

  useEffect(() => {
    if (!on || lastCheckDay() === today) return;
    let live = true;
    void checkNow(today).then((found) => {
      if (live && found !== undefined) setUpdate(found);
    });
    return () => {
      live = false;
    };
  }, [on, today]);

  if (!on || !update || !isNewer(update, installed()) || hidden === updateKey(update)) return null;

  return (
    <Card>
      <Text accessibilityRole="header" style={[type.heading, { color: colors.text }]}>
        {t('update.title', { version: update.version })}
      </Text>
      <Text style={[type.body, { color: colors.text }]}>{t('update.body')}</Text>
      <Button kind="primary" label={t('update.download')} onPress={() => void Linking.openURL(update.url)} />
      <Button
        label={t('update.later')}
        onPress={() => {
          dismiss(updateKey(update));
          setHidden(updateKey(update));
        }}
      />
    </Card>
  );
}
