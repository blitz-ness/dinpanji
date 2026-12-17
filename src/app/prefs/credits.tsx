import { lazy, Suspense } from 'react';

import { AreaStrings } from '@/i18n/AreaStrings';

const Credits = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.CreditsScreen })));

export default function CreditsRoute() {
  return (
    <AreaStrings>
      <Suspense fallback={null}>
        <Credits />
      </Suspense>
    </AreaStrings>
  );
}
