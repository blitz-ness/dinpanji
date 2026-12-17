import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Linking, Text } from 'react-native';

import { PRIVACY_URL, bugReportUrl, versionLabel } from '@/core/feedback';
import { Card, MenuRow, Screen } from '@/ui/components';
import { setGuide } from '@/ui/guide/guide';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

export default function HelpPrefs() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const app = {
    version: Constants.expoConfig?.version ?? '',
    build: Application.nativeBuildVersion,
    language: i18n.language === 'bn' ? ('bn' as const) : ('en' as const),
  };
  return (
    <Screen back title={t('settings.help')}>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.helpBody')}</Text>
        <MenuRow title={t('settings.intro')} onPress={() => setGuide('intro')} />
        <MenuRow title={t('settings.tour')} onPress={() => setGuide('tour')} />
        <MenuRow title={t('settings.report')} detail={t('settings.reportHint')} onPress={() => void Linking.openURL(bugReportUrl(app))} />
        <MenuRow title={t('settings.privacy')} onPress={() => void Linking.openURL(PRIVACY_URL)} />
      </Card>
      <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
        {t('settings.about', { version: versionLabel(app) })}
      </Text>
    </Screen>
  );
}
