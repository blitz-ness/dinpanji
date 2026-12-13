import { getCalendars } from 'expo-localization';
import { useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import type { MergeableStore } from 'tinybase';
import { useStore, useTable, useValue } from 'tinybase/ui-react';

import { dayKey, type DayKey } from '@/core/dates';
import type { FocusSession } from '@/core/focus/focus';
import { normaliseLimit } from '@/core/habits/habit';
import { buildLogs, type HabitLog } from '@/core/habits/log';
import type { WeekReview } from '@/core/habits/review';
import type { CheckIn, Habit } from '@/core/habits/types';
import type { Aim, LifeArea } from '@/core/compass/compass';
import type { DailyOne } from '@/core/daily/daily';
import type { DayLog } from '@/core/daylog/daylog';
import { bodyTraitDays, cleanTarget, type Move, type Targets } from '@/core/body/body';
import { cleanCap, type PlanItem } from '@/core/plan/plan';
import type { Urge } from '@/core/habits/urges';
import { activeDayKeys, normalisePetColor, normalisePetName, petState, type PetColor, type PetState } from '@/core/pet/pet';

import { DeviceContext } from './StoreProvider';
import {
  TABLES,
  VALUES,
  tableToAims,
  tableToAreas,
  tableToCheckIns,
  tableToDailies,
  tableToDayLogs,
  tableToHabitAreas,
  tableToHabits,
  tableToMoves,
  tableToPlanItems,
  tableToRestDays,
  tableToRests,
  tableToReviews,
  tableToSessions,
  tableToUrges,
} from './rows';

/** The app's store. Only valid inside StoreProvider. */
export function useAppStore(): MergeableStore {
  const store = useStore();
  if (!store) throw new Error('useAppStore must be used inside StoreProvider');
  return store as MergeableStore;
}

export function useDeviceId(): string {
  return useContext(DeviceContext);
}

function msToMidnight(): number {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return next.getTime() - now.getTime();
}

/** Today's local day, updated at midnight and whenever the app comes back to the front. */
export function useToday(): DayKey {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const refresh = () => setToday(dayKey(new Date()));
    let timer = setTimeout(function tick() {
      refresh();
      timer = setTimeout(tick, msToMidnight());
    }, msToMidnight());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return today;
}

/** First day of the week from the device's calendar settings (0 = Sunday). */
export function useWeekStart(): number {
  return useMemo(() => {
    const first = getCalendars()[0]?.firstWeekday;
    return typeof first === 'number' && first >= 1 && first <= 7 ? first - 1 : 1;
  }, []);
}

export function useHabits(): Habit[] {
  const table = useTable(TABLES.habits);
  const today = useToday();
  return useMemo(() => tableToHabits(table, today), [table, today]);
}

export function useHabit(id: string | undefined): Habit | undefined {
  const habits = useHabits();
  return useMemo(() => habits.find((h) => h.id === id), [habits, id]);
}

export function useCheckIns(): CheckIn[] {
  const table = useTable(TABLES.checkIns);
  return useMemo(() => tableToCheckIns(table), [table]);
}

export function useLogs(): Map<string, HabitLog> {
  const checkIns = useCheckIns();
  const rests = useTable(TABLES.rests);
  return useMemo(() => buildLogs(checkIns, tableToRests(rests)), [checkIns, rests]);
}

export function useReviews(): WeekReview[] {
  const table = useTable(TABLES.reviews);
  return useMemo(() => tableToReviews(table), [table]);
}

export function useFocusSessions(): FocusSession[] {
  const table = useTable(TABLES.focus);
  return useMemo(() => tableToSessions(table), [table]);
}

/** Urges and slips, oldest first; only those for `habitId` when one is given. */
export function useUrges(habitId?: string): Urge[] {
  const table = useTable(TABLES.urges);
  return useMemo(() => {
    const all = tableToUrges(table);
    return habitId === undefined ? all : all.filter((u) => u.habitId === habitId);
  }, [table, habitId]);
}

export function useHabitLimit(): number {
  return normaliseLimit(useValue(VALUES.habitLimit));
}

/** The local hour, refreshed on the hour and when the app comes back. */
export function useHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => setHour(new Date().getHours());
    const schedule = () => {
      const now = new Date();
      const ms = (60 - now.getMinutes()) * 60_000 - now.getSeconds() * 1000 + 1000;
      timer = setTimeout(() => {
        update();
        schedule();
      }, ms);
    };
    schedule();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return hour;
}

export function useActiveDays(): Set<DayKey> {
  const checkIns = useCheckIns();
  return useMemo(() => activeDayKeys(checkIns), [checkIns]);
}

export function usePet(): PetState {
  const habits = useHabits();
  const logs = useLogs();
  const days = useActiveDays();
  const today = useToday();
  const hour = useHour();
  const moves = useMoves();
  const restDays = useRestDays();
  const bodyOn = useBodyOn();
  return useMemo(
    () => petState(habits, logs, days, today, hour, bodyOn ? bodyTraitDays(moves, today) : undefined, bodyOn ? restDays : undefined),
    [habits, logs, days, today, hour, moves, restDays, bodyOn],
  );
}

export interface PetSettings {
  name: string;
  color: PetColor;
  hidden: boolean;
}

export function usePetSettings(): PetSettings {
  const name = useValue(VALUES.petName);
  const color = useValue(VALUES.petColor);
  const hidden = useValue(VALUES.petHidden);
  return useMemo(() => ({ name: normalisePetName(name), color: normalisePetColor(color), hidden: hidden === true }), [name, color, hidden]);
}

/** Every day's one thing, oldest first. */
export function useDailies(): DailyOne[] {
  const table = useTable(TABLES.daily);
  return useMemo(() => tableToDailies(table), [table]);
}

/** Every day's check-in, oldest first. */
export function useDayLogs(): DayLog[] {
  const table = useTable(TABLES.daylog);
  return useMemo(() => tableToDayLogs(table), [table]);
}

/** Whether the daily check-in shows on Today. Off until turned on. */
export function useDayLogOn(): boolean {
  return useValue(VALUES.dayLogOn) === true;
}

/** Whether the life compass is in use. Off until turned on. */
export function useCompassOn(): boolean {
  return useValue(VALUES.compassOn) === true;
}

/** Life areas in their order, six at most. */
export function useAreas(): LifeArea[] {
  const table = useTable(TABLES.areas);
  return useMemo(() => tableToAreas(table), [table]);
}

/** The year's and quarter's aims, oldest first. */
export function useAims(): Aim[] {
  const table = useTable(TABLES.aims);
  return useMemo(() => tableToAims(table), [table]);
}

/** Which area each habit serves, by habit id. */
export function useHabitAreas(): Map<string, string> {
  const table = useTable(TABLES.habitAreas);
  return useMemo(() => tableToHabitAreas(table), [table]);
}

/** Whether the day planner is in use. Off until turned on. */
export function usePlanOn(): boolean {
  return useValue(VALUES.planOn) === true;
}

/** Minutes of tasks a day can hold. */
export function usePlanCap(): number {
  return cleanCap(useValue(VALUES.planCap));
}

/** Every planned task and inbox item, oldest first. */
export function usePlanItems(): PlanItem[] {
  const table = useTable(TABLES.plan);
  return useMemo(() => tableToPlanItems(table), [table]);
}

/** Whether body and rest is in use. Off until turned on. */
export function useBodyOn(): boolean {
  return useValue(VALUES.bodyOn) === true;
}

/** The weekly movement targets. */
export function useBodyTargets(): Targets {
  const endurance = useValue(VALUES.targetEndurance);
  const strength = useValue(VALUES.targetStrength);
  const mobility = useValue(VALUES.targetMobility);
  return useMemo(
    () => ({
      endurance: cleanTarget('endurance', endurance),
      strength: cleanTarget('strength', strength),
      mobility: cleanTarget('mobility', mobility),
    }),
    [endurance, strength, mobility],
  );
}

/** Every logged movement and breathing session, oldest first. */
export function useMoves(): Move[] {
  const table = useTable(TABLES.moves);
  return useMemo(() => tableToMoves(table), [table]);
}

/** Planned whole-day rests. */
export function useRestDays(): Set<DayKey> {
  const table = useTable(TABLES.restDays);
  return useMemo(() => tableToRestDays(table), [table]);
}
