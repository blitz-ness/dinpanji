import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { Screen } from '@/ui/components';

const EnergyCard = lazy(() => import('@/ui/energy/area').then((m) => ({ default: m.EnergyCard })));

/** How energy usually moves through the day, on a page of its own. */
export default function EnergyRoute() {
  return (
    <AreaStrings>
      <EnergyPage />
    </AreaStrings>
  );
}

function EnergyPage() {
  const { t } = useTranslation();
  return (
    <Screen back title={t('nav.energy')} scene="energy" say={t('scene.energy')}>
      <Suspense fallback={null}>
        <EnergyCard />
      </Suspense>
    </Screen>
  );
}
