import { useMemo } from 'react';

import { daysSinceRest, strainCheck, weekMix, type Strain, type Targets, type WeekMix } from '@/core/body/body';
import { addDays, type DayKey } from '@/core/dates';
import { weekFeel } from '@/core/daylog/daylog';
import { setBodyRest } from '@/store/actions';
import { useAppStore, useBodyTargets, useDayLogs, useHabits, useMoves, useRestDays } from '@/store/hooks';

export interface BodyWeek {
  mix: WeekMix;
  targets: Targets;
  strain: Strain;
  restToday: boolean;
  restTomorrow: boolean;
  sinceRest: number | null;
  allMet: boolean;
}

/** This week's movement against the targets, how heavy it was, and the planned rests. */
export function useBodyWeek(today: DayKey): BodyWeek {
  const moves = useMoves();
  const targets = useBodyTargets();
  const rests = useRestDays();
  const logs = useDayLogs();
  return useMemo(() => {
    const mix = weekMix(moves, today);
    const sleep = weekFeel(logs, today).sleep;
    return {
      mix,
      targets,
      strain: strainCheck(moves, today, sleep),
      restToday: rests.has(today),
      restTomorrow: rests.has(addDays(today, 1)),
      sinceRest: daysSinceRest(rests, today),
      allMet: mix.endurance >= targets.endurance && mix.strength >= targets.strength && mix.mobility >= targets.mobility,
    };
  }, [moves, targets, rests, logs, today]);
}

/** Plans or takes back a whole-day rest; every active habit gets the day off too. */
export function useSetRest(): (day: DayKey, rest: boolean) => void {
  const store = useAppStore();
  const habits = useHabits();
  return (day, rest) =>
    setBodyRest(
      store,
      day,
      rest,
      habits.filter((h) => !h.archived && h.kind !== 'avoid').map((h) => h.id),
    );
}
