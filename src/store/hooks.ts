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
import { attentionTraitDays, type AttentionDay, type Distraction } from '@/core/attention/attention';
import { cleanBirthYear, reflectTraitDays, type Reflection, type UndoneItem } from '@/core/reflect/reflect';
import { bodyTraitDays, cleanTarget, cleanVo2, type Move, type Targets } from '@/core/body/body';
import { cleanCap, type PlanItem } from '@/core/plan/plan';
import type { MoneyMonth } from '@/core/money/money';
import { readingDays, type Book, type Highlight, type ReadDay } from '@/core/reading/reading';
import { pausedDays, pauseRests, type Pause } from '@/core/pause/pause';
import { carerDays, type Contact, type Person } from '@/core/people/people';
import type { Urge } from '@/core/habits/urges';
import { activeDayKeys, normalisePetColor, normalisePetName, petState, type PetColor, type PetState } from '@/core/pet/pet';
import type { PetTrait } from '@/core/pet/traits';
import { restingMood } from '@/core/pet/mood';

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
  tableToAttention,
  tableToDistractions,
  tableToMoves,
  tableToReflections,
  tableToUndone,
  tableToPlanItems,
  tableToRestDays,
  tableToRests,
  tableToReviews,
  tableToSessions,
  tableToUrges,
  tableToMoneyMonths,
  tableToBooks,
  tableToHighlights,
  tableToReadDays,
  tableToPauses,
  tableToPeople,
  tableToContacts,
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

/** Whether habits are in the person's own order instead of by reminder. */
export function useHabitsByHand(): boolean {
  return useValue(VALUES.habitsByHand) === true;
}

export function useHabit(id: string | undefined): Habit | undefined {
  const habits = useHabits();
  return useMemo(() => habits.find((h) => h.id === id), [habits, id]);
}

export function useCheckIns(): CheckIn[] {
  const table = useTable(TABLES.checkIns);
  return useMemo(() => tableToCheckIns(table), [table]);
}

/** Each habit's log, with every day of a gentle season counted as a rest day. */
export function useLogs(): Map<string, HabitLog> {
  const checkIns = useCheckIns();
  const rests = useTable(TABLES.rests);
  const habitIds = Object.keys(useTable(TABLES.habits)).join(',');
  const paused = usePausedDays();
  return useMemo(
    () => buildLogs(checkIns, [...tableToRests(rests), ...pauseRests(habitIds ? habitIds.split(',') : [], paused)]),
    [checkIns, rests, habitIds, paused],
  );
}

/** Gentle seasons, oldest first. */
export function usePauses(): Pause[] {
  const table = useTable(TABLES.pauses);
  return useMemo(() => tableToPauses(table), [table]);
}

/** Every day of a gentle season up to today. */
export function usePausedDays(): Set<DayKey> {
  const pauses = usePauses();
  const today = useToday();
  return useMemo(() => pausedDays(pauses, today), [pauses, today]);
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

/** Trait days the pet gets from the areas that are on, added to those from habits. */
function useAreaTraits(today: DayKey): Map<PetTrait, number> {
  const bodyOn = useBodyOn();
  const attentionOn = useAttentionOn();
  const reflectOn = useReflectOn();
  const moves = useMoves();
  const attention = useAttentionDays();
  const reflections = useReflections();
  const readingOn = useReadingOn();
  const readDays = useReadDays();
  const peopleOn = usePeopleOn();
  const contacts = useContacts();
  return useMemo(() => {
    const out = new Map<PetTrait, number>();
    const add = (trait: PetTrait, days: number) => {
      if (days > 0) out.set(trait, (out.get(trait) ?? 0) + days);
    };
    if (bodyOn) for (const [trait, days] of bodyTraitDays(moves, today)) add(trait, days);
    if (attentionOn) add('calm', attentionTraitDays(attention, today));
    if (reflectOn) add('learner', reflectTraitDays(reflections, today));
    if (readingOn) add('reader', readingDays(readDays, today).size);
    if (peopleOn) add('carer', carerDays(contacts, today));
    return out;
  }, [bodyOn, attentionOn, reflectOn, readingOn, peopleOn, moves, attention, reflections, readDays, contacts, today]);
}

export function usePet(): PetState {
  const habits = useHabits();
  const logs = useLogs();
  const days = useActiveDays();
  const today = useToday();
  const hour = useHour();
  const restDays = useRestDays();
  const bodyOn = useBodyOn();
  const paused = usePausedDays();
  const extra = useAreaTraits(today);
  const restsOn = useValue(VALUES.petRestsOn);
  return useMemo(() => {
    // A gentle season counts like a planned rest: the pet stays content and keeps you company.
    const rests = bodyOn ? (paused.size > 0 ? new Set([...restDays, ...paused]) : restDays) : paused.size > 0 ? paused : undefined;
    const state = petState(habits, logs, days, today, hour, extra, rests);
    return { ...state, mood: restingMood(state.mood, restsOn === today) };
  }, [habits, logs, days, today, hour, extra, restDays, bodyOn, paused, restsOn]);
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

/** Whether the energy schedule shows on Today. Off until turned on. */
export function useEnergyOn(): boolean {
  return useValue(VALUES.energyOn) === true;
}

export function useAdhdOn(): boolean {
  return useValue(VALUES.adhdOn) === true;
}

/** Whether body and rest is in use. Off until turned on. */
export function useBodyOn(): boolean {
  return useValue(VALUES.bodyOn) === true;
}

/** The VO2 max aimed for, or 0 for none. */
export function useVo2Goal(): number {
  return cleanVo2(useValue(VALUES.vo2Goal));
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

/** Whether attention is in use. Off until turned on. */
export function useAttentionOn(): boolean {
  return useValue(VALUES.attentionOn) === true;
}

/** Every day with a phone intention or an offline block, oldest first. */
export function useAttentionDays(): AttentionDay[] {
  const table = useTable(TABLES.attention);
  return useMemo(() => tableToAttention(table), [table]);
}

/** Notes of what was behind a pull toward distraction, oldest first. */
export function useDistractions(): Distraction[] {
  const table = useTable(TABLES.distractions);
  return useMemo(() => tableToDistractions(table), [table]);
}

/** Whether reflection is in use. Off until turned on. */
export function useReflectOn(): boolean {
  return useValue(VALUES.reflectOn) === true;
}

/** Every evening answer, oldest first. */
export function useReflections(): Reflection[] {
  const table = useTable(TABLES.reflections);
  return useMemo(() => tableToReflections(table), [table]);
}

/** Things left undone on purpose, oldest first. */
export function useUndone(): UndoneItem[] {
  const table = useTable(TABLES.undone);
  return useMemo(() => tableToUndone(table), [table]);
}

/** The year of birth for the life-in-weeks picture, or 0. */
export function useBirthYear(): number {
  const year = useValue(VALUES.birthYear);
  const today = useToday();
  return cleanBirthYear(year, today);
}

/** Whether money is in use. Off until turned on. */
export function useMoneyOn(): boolean {
  return useValue(VALUES.moneyOn) === true;
}

/** Each month's look back at money, oldest first. */
export function useMoneyMonths(): MoneyMonth[] {
  const table = useTable(TABLES.moneyMonths);
  return useMemo(() => tableToMoneyMonths(table), [table]);
}

/** Whether the reading log is in use. Off until turned on. */
export function useReadingOn(): boolean {
  return useValue(VALUES.readingOn) === true;
}

export function useBooks(): Book[] {
  const table = useTable(TABLES.books);
  return useMemo(() => tableToBooks(table), [table]);
}

export function useHighlights(): Highlight[] {
  const table = useTable(TABLES.highlights);
  return useMemo(() => tableToHighlights(table), [table]);
}

export function useReadDays(): ReadDay[] {
  const table = useTable(TABLES.readDays);
  return useMemo(() => tableToReadDays(table), [table]);
}

/** Whether People is in use. Off until turned on. */
export function usePeopleOn(): boolean {
  return useValue(VALUES.peopleOn) === true;
}

/** The people who matter to you, by name. */
export function usePeople(): Person[] {
  const table = useTable(TABLES.people);
  return useMemo(() => tableToPeople(table), [table]);
}

/** Times you were in touch, oldest first. */
export function useContacts(): Contact[] {
  const table = useTable(TABLES.contacts);
  return useMemo(() => tableToContacts(table), [table]);
}
