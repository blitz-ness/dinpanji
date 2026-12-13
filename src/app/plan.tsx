import { lazy, Suspense } from 'react';

const Area = lazy(() => import('@/ui/plan/area').then((m) => ({ default: m.PlanScreen })));

/** The screen loads with its Today card's code (see area.ts), so nothing of it is in the first load. */
export default function PlanScreenRoute() {
  return (
    <Suspense fallback={null}>
      <Area />
    </Suspense>
  );
}
