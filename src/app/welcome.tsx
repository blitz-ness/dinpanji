import { lazy, Suspense } from 'react';

const Welcome = lazy(() => import('@/ui/today/chunk').then((m) => ({ default: m.Welcome })));

/** First set-up: one goal, one habit. It loads on demand, so it stays out of the first load. */
export default function WelcomeRoute() {
  return (
    <Suspense fallback={null}>
      <Welcome />
    </Suspense>
  );
}
