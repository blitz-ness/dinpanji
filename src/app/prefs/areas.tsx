import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { Card, Screen } from '@/ui/components';
import { AreaSettings } from '@/ui/settings/AreaSettings';
import { LifeAsks } from '@/ui/settings/LifeAsks';

export default function AreasPrefs() {
  const { t } = useTranslation();
  return (
    <Screen back title={t('settings.areas')}>
      <Card>
        <AreaStrings>
          <AreaSettings />
        </AreaStrings>
      </Card>
      <AreaStrings>
        <LifeAsks />
      </AreaStrings>
    </Screen>
  );
}
