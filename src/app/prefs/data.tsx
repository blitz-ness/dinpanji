import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { Card, MenuRow, Screen, SectionTitle } from '@/ui/components';
import { ExportButtons } from '@/ui/export/ExportData';
import { ImportButtons } from '@/ui/import/ImportData';
import { LockSettings } from '@/ui/lock/LockSettings';
import { SyncSettings } from '@/ui/sync/SyncSettings';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

/** Rendered inside AreaStrings, so its text is read after the strings are in. */
function DataBody() {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.dataBody')}</Text>
        <MenuRow title={t('backups.open')} onPress={() => router.push('/backups')} />
      </Card>
      <LockSettings />
      <SectionTitle info={t('sync.privacy')}>{t('settings.sync')}</SectionTitle>
      <SyncSettings />
      <SectionTitle info={`${t('export.body')}\n\n${t('import.body')}\n\n${t('import.how')}`}>{t('settings.moveData')}</SectionTitle>
      <Card>
        <ExportButtons />
      </Card>
      <Card>
        <ImportButtons />
      </Card>
    </>
  );
}

export default function DataPrefs() {
  const { t } = useTranslation();
  return (
    <Screen back title={t('settings.dataRow')}>
      {/* Backups, sync, export and import text loads with this screen (see i18n/areas.web.ts). */}
      <AreaStrings>
        <DataBody />
      </AreaStrings>
    </Screen>
  );
}
