import { lazy, Suspense } from 'react';

const Area = lazy(() => import('@/ui/reflect/area').then((m) => ({ default: m.ReflectScreen })));

/** The screen loads with its Today card's code (see area.ts), so nothing of it is in the first load. */
export default function ReflectScreenRoute() {
  return (
    <Suspense fallback={null}>
      <Area />
    </Suspense>
  );
}
