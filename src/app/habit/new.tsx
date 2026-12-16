import { lazy, Suspense } from 'react';

const NewHabit = lazy(() => import('@/ui/today/chunk').then((m) => ({ default: m.NewHabit })));

export default function NewHabitScreen() {
  return (
    <Suspense fallback={null}>
      <NewHabit />
    </Suspense>
  );
}
