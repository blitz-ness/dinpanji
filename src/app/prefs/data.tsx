import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Card, MenuRow, Screen, SectionTitle } from '@/ui/components';
import { ExportButtons } from '@/ui/export/ExportData';
import { ImportButtons } from '@/ui/import/ImportData';
import { SyncSettings } from '@/ui/sync/SyncSettings';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

export default function DataPrefs() {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Screen back title={t('settings.dataRow')}>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.dataBody')}</Text>
        <MenuRow title={t('backups.open')} onPress={() => router.push('/backups')} />
      </Card>
      <SectionTitle>{t('settings.sync')}</SectionTitle>
      <SyncSettings />
      <SectionTitle>{t('settings.moveData')}</SectionTitle>
      <Card>
        <ExportButtons />
      </Card>
      <Card>
        <ImportButtons />
      </Card>
    </Screen>
  );
}
