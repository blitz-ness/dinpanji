import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { Screen } from '@/ui/components';

const Support = lazy(() => import('@/ui/adhd/area').then((m) => ({ default: m.SupportScreen })));

/** Focus support settings load with its Today card's code (see ui/adhd/area.ts). */
export default function FocusSupportPrefs() {
  const { t } = useTranslation();
  return (
    <Screen back title={t('settings.adhd')}>
      <AreaStrings>
        <Suspense fallback={null}>
          <Support />
        </Suspense>
      </AreaStrings>
    </Screen>
  );
}
