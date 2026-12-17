import { lazy, Suspense } from 'react';

import { AreaStrings } from '@/i18n/AreaStrings';

const Arrange = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.Arrange })));

export default function ArrangeRoute() {
  return (
    <AreaStrings>
      <Suspense fallback={null}>
        <Arrange />
      </Suspense>
    </AreaStrings>
  );
}
