import { lazy, Suspense } from 'react';

const Area = lazy(() => import('@/ui/money/area').then((m) => ({ default: m.MoneyScreen })));

/** The screen loads with its Today card's code (see area.ts), so nothing of it is in the first load. */
export default function MoneyScreenRoute() {
  return (
    <Suspense fallback={null}>
      <Area />
    </Suspense>
  );
}
