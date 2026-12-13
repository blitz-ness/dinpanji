/**
 * Your health check-up. It loads on demand with the profile, so its code
 * stays out of every other page's first load on the web.
 */
import { lazy, Suspense } from 'react';

const HealthScreen = lazy(() => import('@/ui/persona/ProfileScreen').then((m) => ({ default: m.HealthScreen })));

export default function HealthRoute() {
  return (
    <Suspense fallback={null}>
      <HealthScreen />
    </Suspense>
  );
}
