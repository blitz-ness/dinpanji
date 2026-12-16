import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { versionLabel } from '@/core/feedback';
import { setLanguage, type Language } from '@/i18n';
import { Card, Choice, Screen } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';
import { UpdateSettings } from '@/ui/update/UpdateSettings';

const SettingsMenu = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.SettingsMenu })));

/** Settings sits behind a key on the You tab: language here, everything else on its own page. */
export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const version = versionLabel({
    version: Constants.expoConfig?.version ?? '',
    build: Application.nativeBuildVersion,
  });

  return (
    <Screen back title={t('settings.title')}>
      <Card>
        <Choice<Language>
          label={t('settings.language')}
          options={[
            { value: 'en', label: 'English' },
            { value: 'bn', label: 'বাংলা' },
          ]}
          value={i18n.language === 'bn' ? 'bn' : 'en'}
          onChange={setLanguage}
        />
      </Card>

      <Suspense fallback={null}>
        <SettingsMenu />
      </Suspense>

      <UpdateSettings />

      <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>{t('settings.about', { version })}</Text>
    </Screen>
  );
}
