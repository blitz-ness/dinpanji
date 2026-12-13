import { lazy, Suspense } from 'react';

const Area = lazy(() => import('@/ui/attention/area').then((m) => ({ default: m.AttentionScreen })));

/** The screen loads with its Today card's code (see area.ts), so nothing of it is in the first load. */
export default function AttentionScreenRoute() {
  return (
    <Suspense fallback={null}>
      <Area />
    </Suspense>
  );
}
