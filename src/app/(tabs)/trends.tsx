import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { Screen } from '@/ui/components';

const ProgressBody = lazy(() => import('@/ui/progress/ProgressBody').then((m) => ({ default: m.ProgressBody })));
const TrendsBody = lazy(() => import('@/ui/trends/TrendsBody').then((m) => ({ default: m.TrendsBody })));

/** Trends: habits and Charge over the week, month or year, the body against its usual, then patterns and habit strength. */
export default function TrendsScreen() {
  const { t } = useTranslation();
  return (
    <Screen large title={t('trends.title')}>
      <AreaStrings>
        <Suspense fallback={null}>
          <TrendsBody />
          <ProgressBody />
        </Suspense>
      </AreaStrings>
    </Screen>
  );
}
