import { lazy, Suspense } from 'react';

const Area = lazy(() => import('@/ui/balance/area').then((m) => ({ default: m.BalanceScreen })));

/** The screen loads with its Today card's code (see area.ts), so nothing of it is in the first load. */
export default function BalanceScreenRoute() {
  return (
    <Suspense fallback={null}>
      <Area />
    </Suspense>
  );
}
