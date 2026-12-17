import { usePathname } from 'expo-router';
import { lazy, useEffect } from 'react';

import { introDue } from '@/core/guide/guide';
import { AreaStrings } from '@/i18n/AreaStrings';
import { useLocked } from '@/store/appLock';
import { useHabits } from '@/store/hooks';
import { getLocal, setLocal } from '@/store/local';

import { setGuide, useGuide } from './guide';

const Intro = lazy(() => import('../chunk').then((m) => ({ default: m.Intro })));
const Tour = lazy(() => import('../chunk').then((m) => ({ default: m.Tour })));

const SEEN = 'introSeen';

/** Plays the intro for a new person, and shows it or the tour again when asked. See ADR 72. */
export function GuideHost() {
  const open = useGuide();
  const path = usePathname();
  const habits = useHabits().length;
  const locked = useLocked();
  useEffect(() => {
    if (introDue(getLocal(SEEN) !== null, habits, path)) setGuide('intro');
  }, [habits, path]);
  if (!open || locked) return null;
  return (
    <AreaStrings>
      {open === 'intro' ? (
        <Intro
          onClose={(tour) => {
            setLocal(SEEN, '1');
            setGuide(tour ? 'tour' : null);
          }}
        />
      ) : (
        <Tour hasHabits={habits > 0} onClose={() => setGuide(null)} />
      )}
    </AreaStrings>
  );
}
