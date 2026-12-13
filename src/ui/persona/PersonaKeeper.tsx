/**
 * Once a day, for someone with a profile, runs the day's learning (see
 * daily.ts). It loads the profile code only when there is a profile, and
 * after the first screen is up.
 */
import { useEffect } from 'react';
import { useValue } from 'tinybase/ui-react';

import { useAppStore, useCheckIns, useDayLogs, useFocusSessions, useHabits, useLogs, useMoves, useToday } from '@/store/hooks';
import { VALUES } from '@/store/rows';

export function PersonaKeeper() {
  const store = useAppStore();
  const raw = useValue(VALUES.persona);
  const habits = useHabits();
  const checkIns = useCheckIns();
  const logs = useLogs();
  const sessions = useFocusSessions();
  const dayLogs = useDayLogs();
  const moves = useMoves();
  const today = useToday();

  useEffect(() => {
    if (typeof raw !== 'string' || raw === '') return;
    let live = true;
    void import('@/ui/persona/ProfileScreen').then(({ dailyLearning }) =>
      dailyLearning(store, { habits, checkIns, logs, sessions, dayLogs, moves, today }, () => live),
    );
    return () => {
      live = false;
    };
  }, [store, raw, habits, checkIns, logs, sessions, dayLogs, moves, today]);

  return null;
}
