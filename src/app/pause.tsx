import { lazy, Suspense } from 'react';

const Area = lazy(() => import('@/ui/pause/area').then((m) => ({ default: m.PauseScreen })));

/** The screen loads with its Today card's code (see area.ts), so nothing of it is in the first load. */
export default function PauseScreenRoute() {
  return (
    <Suspense fallback={null}>
      <Area />
    </Suspense>
  );
}
