import { lazy, Suspense } from 'react';

const Area = lazy(() => import('@/ui/reading/area').then((m) => ({ default: m.ReadingScreen })));

/** The screen loads with its Today card's code (see area.ts), so nothing of it is in the first load. */
export default function ReadingScreenRoute() {
  return (
    <Suspense fallback={null}>
      <Area />
    </Suspense>
  );
}
