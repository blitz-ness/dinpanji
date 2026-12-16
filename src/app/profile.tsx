/**
 * Your profile. The screen and everything behind it load on demand, so the
 * profile code stays out of every other page's first load on the web.
 */
import { lazy, Suspense } from 'react';

const ProfileScreen = lazy(() => import('@/ui/today/chunk').then((m) => ({ default: m.ProfileScreen })));

export default function ProfileRoute() {
  return (
    <Suspense fallback={null}>
      <ProfileScreen />
    </Suspense>
  );
}
