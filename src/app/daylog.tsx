import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { useToday } from '@/store/hooks';
import { Screen } from '@/ui/components';

const DayLogCard = lazy(() => import('@/ui/DayLogCard').then((m) => ({ default: m.DayLogCard })));

/** The ten-second check-in, on a page of its own. */
export default function DayLogRoute() {
  return (
    <AreaStrings>
      <DayLogPage />
    </AreaStrings>
  );
}

function DayLogPage() {
  const { t } = useTranslation();
  const today = useToday();
  return (
    <Screen back title={t('nav.dayLog')} scene="daylog" say={t('daylog.hint')}>
      <Suspense fallback={null}>
        <DayLogCard key={today} today={today} />
      </Suspense>
    </Screen>
  );
}
