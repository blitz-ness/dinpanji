import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Text } from 'react-native';

import { PRIVACY_URL, bugReportUrl, versionLabel } from '@/core/feedback';
import { Card, MenuRow, Screen, Toggle } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';
import { isCheckOn, setCheckOn } from '@/ui/update/updateCheck';

export default function HelpPrefs() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const [updatesOn, setUpdatesOn] = useState(isCheckOn);
  const app = {
    version: Constants.expoConfig?.version ?? '',
    build: Application.nativeBuildVersion,
    language: i18n.language === 'bn' ? ('bn' as const) : ('en' as const),
  };
  return (
    <Screen back title={t('settings.help')}>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.helpBody')}</Text>
        <MenuRow title={t('settings.report')} detail={t('settings.reportHint')} onPress={() => void Linking.openURL(bugReportUrl(app))} />
        <MenuRow title={t('settings.privacy')} onPress={() => void Linking.openURL(PRIVACY_URL)} />
      </Card>
      {Platform.OS === 'android' ? (
        <Card>
          <Toggle
            label={t('settings.updates')}
            hint={t('settings.updatesHint')}
            value={updatesOn}
            onChange={(on) => {
              setCheckOn(on);
              setUpdatesOn(on);
            }}
          />
        </Card>
      ) : null}
      <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
        {t('settings.about', { version: versionLabel(app) })}
      </Text>
    </Screen>
  );
}
