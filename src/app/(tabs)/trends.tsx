import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { Screen } from '@/ui/components';
import { skies } from '@/ui/tokens';

const Galaxy = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.Galaxy })));
const ProgressBody = lazy(() => import('@/ui/progress/ProgressBody').then((m) => ({ default: m.ProgressBody })));
const TrendsBody = lazy(() => import('@/ui/trends/TrendsBody').then((m) => ({ default: m.TrendsBody })));

/** Trends: your days as a galaxy, then habits and Charge over the week, month or year, the body against its usual, then patterns and habit strength. */
export default function TrendsScreen() {
  const { t } = useTranslation();
  return (
    <Screen
      large
      title={t('trends.title')}
      sky={skies.night[0]}
      hero={
        <AreaStrings fallback={<View style={{ height: 400, backgroundColor: skies.night[0] }} />}>
          <Galaxy />
        </AreaStrings>
      }
    >
      <AreaStrings>
        <Suspense fallback={null}>
          <TrendsBody />
          <ProgressBody />
        </Suspense>
      </AreaStrings>
    </Screen>
  );
}
