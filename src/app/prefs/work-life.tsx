import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { Screen } from '@/ui/components';

const Settings = lazy(() => import('@/ui/balance/area').then((m) => ({ default: m.WorkSettings })));

/** Work-life balance settings load with their own chunk (see ui/balance/area.ts). */
export default function WorkLifePrefs() {
  const { t } = useTranslation();
  return (
    <Screen back title={t('settings.work')}>
      <AreaStrings>
        <Suspense fallback={null}>
          <Settings />
        </Suspense>
      </AreaStrings>
    </Screen>
  );
}
