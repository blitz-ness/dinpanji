/**
 * Every change to the data goes through these functions. Each device only
 * ever adds to or changes its own check-in rows, so changes made on two
 * devices at once merge without losing either.
 */
import { getUniqueId } from 'tinybase/common';
import type { MergeableStore, Store } from 'tinybase';

import type { DayKey } from '@/core/dates';
import { cleanCraft, type FocusSession } from '@/core/focus/focus';
import { applyDelta, type CheckInChange } from '@/core/habits/checkin';
import { cleanNote, cleanOfflineMinutes, cleanOfflineStart, cleanPhoneLimit, type Kept, type Trigger } from '@/core/attention/attention';
import { cleanBirthYear, cleanReflection, cleanUndone, promptFor } from '@/core/reflect/reflect';
import { cleanMoneyText, isMonthKey, type MonthKey } from '@/core/money/money';
import {
  cleanAuthor,
  cleanHighlight,
  cleanHighlightNote,
  cleanReadMinutes,
  cleanTitle,
  readDayId,
  type BookStatus,
  type ReadLevel,
} from '@/core/reading/reading';
import { cleanPauseNote, endingFor, normalisePause, overlaps, type PauseReason } from '@/core/pause/pause';
import { cleanPersonName, cleanPersonNote, MAX_PEOPLE, type ContactKind, type TouchEvery } from '@/core/people/people';
import type { Placed } from '@/core/habits/arrange';
import { cleanMoveMinutes, cleanTarget, cleanVo2, HEALTH_MOVE_PREFIX, type MoveKind, type Targets } from '@/core/body/body';
import { cleanAimText, cleanAreaName, cleanEmoji, MAX_AREAS } from '@/core/compass/compass';
import { cleanDailyText } from '@/core/daily/daily';
import {
  cleanCap,
  cleanItemMinutes,
  cleanPlanText,
  cleanStart,
  DEFAULT_DEEP_MINUTES,
  DEFAULT_ITEM_MINUTES,
  oneBlockDay,
  oneBlockId,
} from '@/core/plan/plan';
import { cleanField, normaliseDayLog, type DayLogField } from '@/core/daylog/daylog';
import { HEALTH_DEVICE, type HealthWrite } from '@/core/health/health';
import type { Pact } from '@/core/habits/pact';
import type { WeekReview } from '@/core/habits/review';
import type { Habit } from '@/core/habits/types';
import type { Urge, UrgeTrigger } from '@/core/habits/urges';
import { normalisePetColor, normalisePetName, type PetColor } from '@/core/pet/pet';

import {
  TABLES,
  VALUES,
  areaToRow,
  checkInId,
  dailyToRow,
  habitToRow,
  restId,
  reviewToRow,
  sessionToRow,
  tableToAreas,
  tableToPauses,
  urgeToRow,
  planItemToRow,
} from './rows';

type AnyStore = Store | MergeableStore;

/** Saves the person's own order. Only what changed is written, so there is little to sync. */
export function arrangeHabits(store: AnyStore, places: readonly Placed[]): void {
  store.transaction(() => {
    for (const { id, timeOfDay, order } of places) {
      if (!store.hasRow(TABLES.habits, id)) continue;
      if (store.getCell(TABLES.habits, id, 'timeOfDay') !== timeOfDay) store.setCell(TABLES.habits, id, 'timeOfDay', timeOfDay);
      if (store.getCell(TABLES.habits, id, 'order') !== order) store.setCell(TABLES.habits, id, 'order', order);
    }
    store.setValue(VALUES.habitsByHand, true);
  });
}

/** Back to the order of the reminders. */
export function arrangeByReminder(store: AnyStore): void {
  store.setValue(VALUES.habitsByHand, false);
}

export function createHabit(store: AnyStore, habit: Omit<Habit, 'id' | 'order'>): string {
  const id = getUniqueId(12);
  const orders = Object.values(store.getTable(TABLES.habits))
    .map((row) => row.order)
    .filter((o): o is number => typeof o === 'number');
  const order = orders.length > 0 ? Math.max(...orders) + 1 : 0;
  store.setRow(TABLES.habits, id, habitToRow({ ...habit, order }));
  return id;
}

export function updateHabit(store: AnyStore, habit: Habit): void {
  const { id, ...rest } = habit;
  store.setPartialRow(TABLES.habits, id, habitToRow(rest));
}

export function setArchived(store: AnyStore, habitId: string, archived: boolean): void {
  store.setCell(TABLES.habits, habitId, 'archived', archived);
}

/** Links the habit to do instead of one being broken; empty takes the link away. */
export function setInstead(store: AnyStore, habitId: string, insteadId: string): void {
  store.setCell(TABLES.habits, habitId, 'insteadId', insteadId);
}

export function setPact(store: AnyStore, habitId: string, pact: Pact | null): void {
  store.setCell(TABLES.habits, habitId, 'pact', pact ? JSON.stringify(pact) : '');
}

/** Deletes a habit and all of its history. Archiving is the gentler choice. */
export function deleteHabit(store: AnyStore, habitId: string): void {
  store.transaction(() => {
    store.delRow(TABLES.habits, habitId);
    for (const table of [TABLES.checkIns, TABLES.rests, TABLES.urges]) {
      for (const [rowId, row] of Object.entries(store.getTable(table))) {
        if (row.habitId === habitId) store.delRow(table, rowId);
      }
    }
    // Focus time stays on the scoreboard, no longer tied to the habit.
    for (const [rowId, row] of Object.entries(store.getTable(TABLES.focus))) {
      if (row.habitId === habitId) store.setCell(TABLES.focus, rowId, 'habitId', '');
    }
  });
}

function rowsForDay(store: AnyStore, habitId: string, day: DayKey) {
  return Object.entries(store.getTable(TABLES.checkIns)).filter(([, row]) => row.habitId === habitId && row.day === day);
}

/** Adds `delta` to the day (negative takes away), never going below zero. */
export function changeAmount(store: AnyStore, habitId: string, day: DayKey, device: string, delta: number, now: number): void {
  store.transaction(() => {
    const ownId = checkInId(habitId, day, device);
    const rows = rowsForDay(store, habitId, day);
    const ownAmount = Number(store.getCell(TABLES.checkIns, ownId, 'amount') ?? 0);
    const others = rows.filter(([id]) => id !== ownId);
    const othersAmount = others.reduce((sum, [, row]) => sum + Number(row.amount ?? 0), 0);
    const { own, takeFromOthers } = applyDelta(ownAmount, othersAmount, delta);

    let left = takeFromOthers;
    for (const [id, row] of others) {
      if (left <= 0) break;
      const amount = Number(row.amount ?? 0);
      const take = Math.min(amount, left);
      left -= take;
      if (amount - take <= 0 && row.tiny !== true) store.delRow(TABLES.checkIns, id);
      else store.setPartialRow(TABLES.checkIns, id, { amount: amount - take, at: now });
    }

    const ownTiny = store.getCell(TABLES.checkIns, ownId, 'tiny') === true;
    if (own <= 0 && !ownTiny) {
      store.delRow(TABLES.checkIns, ownId);
    } else {
      store.setRow(TABLES.checkIns, ownId, { habitId, day, device, amount: own, tiny: ownTiny, at: now });
    }
  });
}

/** Marks the tiny version done for the day: it counts as a full check-in. */
export function checkInTiny(store: AnyStore, habitId: string, day: DayKey, device: string, now: number): void {
  const id = checkInId(habitId, day, device);
  const amount = Number(store.getCell(TABLES.checkIns, id, 'amount') ?? 0);
  store.setRow(TABLES.checkIns, id, { habitId, day, device, amount, tiny: true, at: now });
}

/** Removes every device's check-in for the day. */
export function clearDay(store: AnyStore, habitId: string, day: DayKey): void {
  store.transaction(() => {
    for (const [id] of rowsForDay(store, habitId, day)) store.delRow(TABLES.checkIns, id);
  });
}

export function applyCheckIn(store: AnyStore, habitId: string, day: DayKey, device: string, change: CheckInChange, now: number): void {
  switch (change.type) {
    case 'clear':
      clearDay(store, habitId, day);
      return;
    case 'add':
      changeAmount(store, habitId, day, device, change.amount, now);
      return;
    case 'tiny':
      checkInTiny(store, habitId, day, device, now);
      return;
  }
}

export function setRestDay(store: AnyStore, habitId: string, day: DayKey, rest: boolean): void {
  const id = restId(habitId, day);
  if (rest) store.setRow(TABLES.rests, id, { habitId, day });
  else store.delRow(TABLES.rests, id);
}

export function setHabitLimit(store: AnyStore, limit: number): void {
  store.setValue(VALUES.habitLimit, limit);
}

export function setPetName(store: AnyStore, name: string): void {
  store.setValue(VALUES.petName, normalisePetName(name));
}

export function setPetColor(store: AnyStore, color: PetColor): void {
  store.setValue(VALUES.petColor, normalisePetColor(color));
}

/** Calm mode: hides the pet and shows only the tracker. */
export function setPetHidden(store: AnyStore, hidden: boolean): void {
  store.setValue(VALUES.petHidden, hidden);
}

/** How absorbed a finished focus session felt, 1 to 5; the same number again clears it. */
export function setSessionFlow(store: AnyStore, id: string, flow: number): void {
  if (!store.hasRow(TABLES.focus, id) || !Number.isInteger(flow) || flow < 1 || flow > 5) return;
  if (store.getCell(TABLES.focus, id, 'flow') === flow) store.delCell(TABLES.focus, id, 'flow');
  else store.setCell(TABLES.focus, id, 'flow', flow);
}

/** How good the work of a finished focus session was, 1 to 3; the same number again clears it. */
export function setSessionCraft(store: AnyStore, id: string, craft: number): void {
  if (!store.hasRow(TABLES.focus, id) || cleanCraft(craft) === 0) return;
  if (store.getCell(TABLES.focus, id, 'craft') === craft) store.delCell(TABLES.focus, id, 'craft');
  else store.setCell(TABLES.focus, id, 'craft', craft);
}

/** Saves a finished weekly review. Doing the review again for the same week replaces it. */
export function saveReview(store: AnyStore, review: WeekReview): void {
  store.setRow(TABLES.reviews, review.weekStart, reviewToRow(review));
}

/**
 * Keeps a finished focus session. When it was for a minutes habit that still
 * exists, its minutes count towards that habit on the day the session began.
 * Saving the same session twice changes nothing.
 */
export function logFocusSession(store: AnyStore, session: FocusSession, now: number): void {
  if (store.hasRow(TABLES.focus, session.id)) return;
  store.transaction(() => {
    store.setRow(TABLES.focus, session.id, sessionToRow(session));
    if (session.habitId && store.getCell(TABLES.habits, session.habitId, 'kind') === 'minutes') {
      changeAmount(store, session.habitId, session.day, session.device, session.minutes, now);
    }
  });
}

/**
 * Logs an urge for a habit being quit. A slip also takes back the day's
 * "held back" check-in, from every device. Logging the same urge twice
 * changes nothing.
 */
export function logUrge(store: AnyStore, urge: Urge): void {
  if (store.hasRow(TABLES.urges, urge.id)) return;
  store.transaction(() => {
    store.setRow(TABLES.urges, urge.id, urgeToRow(urge));
    if (urge.slipped) clearDay(store, urge.habitId, urge.day);
  });
}

/** Takes back an urge logged by mistake. A day cleared by a slip stays cleared. */
export function removeUrge(store: AnyStore, id: string): void {
  store.delRow(TABLES.urges, id);
}

/** Notes what set an urge off, after it was logged. */
export function setUrgeTrigger(store: AnyStore, id: string, trigger: UrgeTrigger | ''): void {
  if (store.hasRow(TABLES.urges, id)) store.setCell(TABLES.urges, id, 'trigger', trigger);
}

/**
 * Picks or changes the day's one thing. Changing only the words keeps it
 * done if it was; empty text takes it away.
 */
export function setDailyOne(store: AnyStore, day: DayKey, text: string, frog: boolean): void {
  const clean = cleanDailyText(text);
  const block = oneBlockOn(store, day);
  store.transaction(() => {
    if (!clean) {
      store.delRow(TABLES.daily, day);
      if (block) store.delRow(TABLES.plan, block);
      return;
    }
    const doneAt = store.getCell(TABLES.daily, day, 'doneAt');
    store.setRow(TABLES.daily, day, dailyToRow({ day, text: clean, frog, doneAt: typeof doneAt === 'number' ? doneAt : 0 }));
    if (block) store.setCell(TABLES.plan, block, 'text', clean);
  });
}

/** Marks the day's one thing done at `at`, or open again with 0. */
export function setDailyDone(store: AnyStore, day: DayKey, at: number): void {
  if (!store.hasRow(TABLES.daily, day)) return;
  const block = oneBlockOn(store, day);
  store.transaction(() => {
    store.setCell(TABLES.daily, day, 'doneAt', at > 0 ? at : 0);
    if (block) store.setCell(TABLES.plan, block, 'doneAt', at > 0 ? at : 0);
  });
}

/** The id of the planned block for a day's one thing, while it is still on that day. */
function oneBlockOn(store: AnyStore, day: DayKey): string | null {
  const id = oneBlockId(day);
  return oneBlockDay(id, store.getCell(TABLES.plan, id, 'day')) ? id : null;
}

/** Gives the day's one thing its own deep work block. Its words and its tick stay the same in both places. */
export function blockDailyOne(store: AnyStore, day: DayKey, start: number, now: number): void {
  const text = store.getCell(TABLES.daily, day, 'text');
  const id = oneBlockId(day);
  if (typeof text !== 'string' || store.hasRow(TABLES.plan, id)) return;
  store.setRow(
    TABLES.plan,
    id,
    planItemToRow({
      id,
      text,
      day,
      start: cleanStart(start),
      minutes: DEFAULT_DEEP_MINUTES,
      deep: true,
      doneAt: 0,
      areaId: '',
      createdAt: now,
    }),
  );
}

/** Tags the day's one thing as the frog, or takes the tag off. */
export function setDailyFrog(store: AnyStore, day: DayKey, frog: boolean): void {
  if (store.hasRow(TABLES.daily, day)) store.setCell(TABLES.daily, day, 'frog', frog);
}

/**
 * Writes what Health Connect reported. Each habit and day has one Health
 * Connect check-in, shared by every phone, so two phones reading the same
 * account don't count twice. Check-ins made by hand stay as they are.
 */
export function applyHealthWrites(store: AnyStore, writes: HealthWrite[], now: number): void {
  if (writes.length === 0) return;
  store.transaction(() => {
    for (const w of writes) {
      const id = checkInId(w.habitId, w.day, HEALTH_DEVICE);
      if (w.amount <= 0) store.delRow(TABLES.checkIns, id);
      else
        store.setRow(TABLES.checkIns, id, {
          habitId: w.habitId,
          day: w.day,
          device: HEALTH_DEVICE,
          amount: w.amount,
          tiny: false,
          at: now,
        });
    }
  });
}

/**
 * Sets one field of the day's check-in; 0 or an empty word clears it. A day
 * with nothing left is removed. Each field is its own cell, so mood logged on
 * one device and sleep on another merge into one day.
 */
export function setDayLogField(store: AnyStore, day: DayKey, field: DayLogField, value: number | string): void {
  store.transaction(() => {
    store.setCell(TABLES.daylog, day, field, cleanField(field, value));
    if (!normaliseDayLog(day, store.getRow(TABLES.daylog, day))) store.delRow(TABLES.daylog, day);
  });
}

/** Shows or hides the daily check-in on Today. */
export function setDayLogOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.dayLogOn, on);
}

/** Shows or hides the life compass. */
export function setCompassOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.compassOn, on);
}

/** Adds a life area at the end. Returns its id, or null when the name is empty or six areas already exist. */
export function addArea(store: AnyStore, name: string, emoji: string): string | null {
  const clean = cleanAreaName(name);
  const areas = tableToAreas(store.getTable(TABLES.areas));
  if (!clean || areas.length >= MAX_AREAS) return null;
  const id = getUniqueId(12);
  const order = areas.length > 0 ? Math.max(...areas.map((a) => a.order)) + 1 : 0;
  store.setRow(TABLES.areas, id, areaToRow({ name: clean, emoji: cleanEmoji(emoji), order }));
  return id;
}

/** Renames an area. An empty name keeps the old one. */
export function updateArea(store: AnyStore, id: string, name: string, emoji: string): void {
  const clean = cleanAreaName(name);
  if (!clean || !store.hasRow(TABLES.areas, id)) return;
  store.transaction(() => {
    store.setCell(TABLES.areas, id, 'name', clean);
    store.setCell(TABLES.areas, id, 'emoji', cleanEmoji(emoji));
  });
}

/** Removes an area and its links. Habits and aims stay; they just serve no area. */
export function removeArea(store: AnyStore, id: string): void {
  store.transaction(() => {
    store.delRow(TABLES.areas, id);
    for (const [habitId, row] of Object.entries(store.getTable(TABLES.habitAreas))) {
      if (row.areaId === id) store.delRow(TABLES.habitAreas, habitId);
    }
    for (const [period, row] of Object.entries(store.getTable(TABLES.aims))) {
      if (row.areaId === id) store.setCell(TABLES.aims, period, 'areaId', '');
    }
  });
}

/** Links a habit to an area, or unlinks it with ''. */
export function linkHabitArea(store: AnyStore, habitId: string, areaId: string): void {
  if (areaId) store.setRow(TABLES.habitAreas, habitId, { areaId });
  else store.delRow(TABLES.habitAreas, habitId);
}

/** Sets the aim for a year ("2026") or quarter ("2026-Q4"). Empty text removes it. */
export function setAim(store: AnyStore, period: string, text: string, areaId: string): void {
  const clean = cleanAimText(text);
  if (!clean) {
    store.delRow(TABLES.aims, period);
    return;
  }
  store.transaction(() => {
    store.setCell(TABLES.aims, period, 'text', clean);
    store.setCell(TABLES.aims, period, 'areaId', areaId);
    if (!store.hasCell(TABLES.aims, period, 'doneAt')) store.setCell(TABLES.aims, period, 'doneAt', 0);
  });
}

/** Marks an aim reached (a time) or open again (0). */
export function setAimDone(store: AnyStore, period: string, at: number): void {
  if (store.hasRow(TABLES.aims, period)) store.setCell(TABLES.aims, period, 'doneAt', at > 0 ? at : 0);
}

/** Shows or hides the day planner. */
export function setPlanOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.planOn, on);
}

/** How many minutes of tasks a day can hold before the planner says it is too full. */
export function setPlanCap(store: AnyStore, minutes: number): void {
  store.setValue(VALUES.planCap, cleanCap(minutes));
}

/** Adds a task to a day, or to the inbox with day ''. Returns its id, or null for empty text. */
export function addPlanItem(store: AnyStore, text: string, day: DayKey | '', now: number): string | null {
  const clean = cleanPlanText(text);
  if (!clean) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.plan, id, {
    text: clean,
    day,
    start: -1,
    minutes: DEFAULT_ITEM_MINUTES,
    deep: false,
    doneAt: 0,
    areaId: '',
    createdAt: now,
  });
  return id;
}

export interface PlanChange {
  text?: string;
  start?: number;
  minutes?: number;
  deep?: boolean;
  areaId?: string;
  urgent?: boolean;
  important?: boolean;
}

/** Changes some fields of a task. Empty text leaves the text as it was. */
export function updatePlanItem(store: AnyStore, id: string, change: PlanChange): void {
  if (!store.hasRow(TABLES.plan, id)) return;
  store.transaction(() => {
    if (change.text !== undefined) {
      const clean = cleanPlanText(change.text);
      const day = oneBlockDay(id, store.getCell(TABLES.plan, id, 'day'));
      if (clean) store.setCell(TABLES.plan, id, 'text', clean);
      if (clean && day && store.hasRow(TABLES.daily, day)) store.setCell(TABLES.daily, day, 'text', clean);
    }
    if (change.start !== undefined) store.setCell(TABLES.plan, id, 'start', cleanStart(change.start));
    if (change.minutes !== undefined) store.setCell(TABLES.plan, id, 'minutes', cleanItemMinutes(change.minutes));
    if (change.deep !== undefined) store.setCell(TABLES.plan, id, 'deep', change.deep);
    if (change.areaId !== undefined) store.setCell(TABLES.plan, id, 'areaId', change.areaId);
    if (change.urgent !== undefined) store.setCell(TABLES.plan, id, 'urgent', change.urgent);
    if (change.important !== undefined) store.setCell(TABLES.plan, id, 'important', change.important);
  });
}

/** Marks a task done (a time) or open again (0). */
export function setPlanDone(store: AnyStore, id: string, at: number): void {
  if (!store.hasRow(TABLES.plan, id)) return;
  const day = oneBlockDay(id, store.getCell(TABLES.plan, id, 'day'));
  if (day && store.hasRow(TABLES.daily, day)) setDailyDone(store, day, at);
  else store.setCell(TABLES.plan, id, 'doneAt', at > 0 ? at : 0);
}

/** Moves tasks to a day, or back to the inbox with ''. A moved task loses its time, which was for the old day. */
export function movePlanItems(store: AnyStore, ids: string[], day: DayKey | ''): void {
  store.transaction(() => {
    for (const id of ids) {
      if (!store.hasRow(TABLES.plan, id)) continue;
      store.setCell(TABLES.plan, id, 'day', day);
      store.setCell(TABLES.plan, id, 'start', -1);
    }
  });
}

export function removePlanItem(store: AnyStore, id: string): void {
  store.delRow(TABLES.plan, id);
}

/** Shows or hides the day's energy schedule. */
export function setEnergyOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.energyOn, on);
}

export function setAdhdOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.adhdOn, on);
}

export function setAdhdRewards(store: AnyStore, rewards: readonly string[]): void {
  store.setValue(VALUES.adhdRewards, JSON.stringify(rewards));
}

/** Shows or hides the calm card: breathing, stretch and yoga. */
export function setCalmOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.calmOn, on);
}

/** Shows or hides body and rest. */
export function setBodyOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.bodyOn, on);
}

const TARGET_VALUES = { endurance: VALUES.targetEndurance, strength: VALUES.targetStrength, mobility: VALUES.targetMobility } as const;

/** A weekly target: endurance in minutes, strength and mobility in days. */
export function setBodyTarget(store: AnyStore, kind: keyof Targets, value: number): void {
  store.setValue(TARGET_VALUES[kind], cleanTarget(kind, value));
}

/** Sets the VO2 max goal. */
export function setVo2Goal(store: AnyStore, value: number): void {
  store.setValue(VALUES.vo2Goal, cleanVo2(value));
}

/** Logs some movement or breathing. Returns its id, or null when there were no minutes. */
export function addMove(store: AnyStore, day: DayKey, kind: MoveKind, minutes: number, now: number): string | null {
  const clean = cleanMoveMinutes(minutes);
  if (clean <= 0) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.moves, id, { day, kind, minutes: clean, at: now });
  return id;
}

export function removeMove(store: AnyStore, id: string): void {
  store.delRow(TABLES.moves, id);
}

/**
 * Writes the exercise minutes Health saw as endurance, one row per day keyed
 * `health|day`, so reading again replaces the day rather than adding to it.
 * A day with no minutes is cleared.
 */
export function setHealthMoves(store: AnyStore, days: { day: DayKey; minutes: number }[], now: number): number {
  let changed = 0;
  store.transaction(() => {
    for (const { day, minutes } of days) {
      const id = `${HEALTH_MOVE_PREFIX}${day}`;
      const clean = cleanMoveMinutes(minutes);
      const before = store.getCell(TABLES.moves, id, 'minutes');
      if (clean <= 0) {
        if (store.hasRow(TABLES.moves, id)) {
          store.delRow(TABLES.moves, id);
          changed++;
        }
        continue;
      }
      if (before === clean) continue;
      store.setRow(TABLES.moves, id, { day, kind: 'endurance', minutes: clean, at: now });
      changed++;
    }
  });
  return changed;
}

/**
 * Plans a rest day for the whole of you: the day is kept, and each habit
 * given here gets a rest day too, so no streak breaks and the pet stays calm.
 * Taking it back clears those habits' rest days for that day.
 */
export function setBodyRest(store: AnyStore, day: DayKey, rest: boolean, habitIds: string[]): void {
  store.transaction(() => {
    if (rest) store.setRow(TABLES.restDays, day, { day });
    else store.delRow(TABLES.restDays, day);
    for (const habitId of habitIds) setRestDay(store, habitId, day, rest);
  });
}

/** Shows or hides attention. */
export function setAttentionOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.attentionOn, on);
}

/** Sets the day's phone-time intention in minutes; 0 takes it away. */
export function setPhoneLimit(store: AnyStore, day: DayKey, minutes: number): void {
  store.setCell(TABLES.attention, day, 'phoneLimit', cleanPhoneLimit(minutes));
}

/** Whether the day's intention was kept: 1 yes, 2 no, 0 not said. */
export function setKept(store: AnyStore, day: DayKey, kept: Kept): void {
  store.setCell(TABLES.attention, day, 'kept', kept);
}

/** Sets the day's offline block, or clears it with a start of -1. */
export function setOffline(store: AnyStore, day: DayKey, start: number, minutes: number): void {
  store.transaction(() => {
    store.setCell(TABLES.attention, day, 'offlineStart', cleanOfflineStart(start));
    store.setCell(TABLES.attention, day, 'offlineMinutes', cleanOfflineMinutes(minutes));
  });
}

/** Notes a pull toward distraction and what was behind it. */
export function addDistraction(store: AnyStore, day: DayKey, trigger: Trigger, text: string, now: number): string {
  const id = getUniqueId(12);
  store.setRow(TABLES.distractions, id, { day, at: now, trigger, text: cleanNote(text) });
  return id;
}

export function removeDistraction(store: AnyStore, id: string): void {
  store.delRow(TABLES.distractions, id);
}

/** Shows or hides reflection. */
export function setReflectOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.reflectOn, on);
}

/** Saves the evening answer for a day, with that day's question. Empty text removes it. */
export function setReflection(store: AnyStore, day: DayKey, text: string): void {
  const clean = cleanReflection(text);
  if (!clean) store.delRow(TABLES.reflections, day);
  else store.setRow(TABLES.reflections, day, { prompt: promptFor(day), text: clean });
}

/** Adds something you choose to leave undone. Returns its id, or null for empty text. */
export function addUndone(store: AnyStore, text: string, now: number): string | null {
  const clean = cleanUndone(text);
  if (!clean) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.undone, id, { text: clean, at: now });
  return id;
}

export function removeUndone(store: AnyStore, id: string): void {
  store.delRow(TABLES.undone, id);
}

/** The year of birth for the life-in-weeks picture; 0 forgets it. */
export function setBirthYear(store: AnyStore, year: number, today: DayKey): void {
  const clean = cleanBirthYear(year, today);
  if (clean) store.setValue(VALUES.birthYear, clean);
  else store.delValue(VALUES.birthYear);
}

/** Shows or hides money. */
export function setMoneyOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.moneyOn, on);
}

/** Saves the look back at a month. All three empty removes it. */
export function setMoneyMonth(store: AnyStore, month: MonthKey, well: string, regret: string, change: string): void {
  if (!isMonthKey(month)) return;
  const row = { well: cleanMoneyText(well), regret: cleanMoneyText(regret), change: cleanMoneyText(change) };
  if (!row.well && !row.regret && !row.change) store.delRow(TABLES.moneyMonths, month);
  else store.setRow(TABLES.moneyMonths, month, row);
}

/** Shows or hides the reading log. */
export function setReadingOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.readingOn, on);
}

/** Adds a book. Returns its id, or null without a title. */
export function addBook(store: AnyStore, title: string, author: string, status: BookStatus, today: DayKey, now: number): string | null {
  const clean = cleanTitle(title);
  if (!clean) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.books, id, {
    title: clean,
    author: cleanAuthor(author),
    status,
    startedOn: status === 'later' ? '' : today,
    finishedOn: status === 'done' ? today : '',
    createdAt: now,
  });
  return id;
}

/** Moves a book to another shelf, dating the start or the finish. */
export function setBookStatus(store: AnyStore, id: string, status: BookStatus, today: DayKey): void {
  if (!store.hasRow(TABLES.books, id)) return;
  store.transaction(() => {
    store.setCell(TABLES.books, id, 'status', status);
    if (status !== 'later' && !store.getCell(TABLES.books, id, 'startedOn')) store.setCell(TABLES.books, id, 'startedOn', today);
    store.setCell(TABLES.books, id, 'finishedOn', status === 'done' ? today : '');
  });
}

/** How closely to read a book; the same level again clears it. */
export function setReadLevel(store: AnyStore, id: string, level: ReadLevel): void {
  if (!store.hasRow(TABLES.books, id)) return;
  if (store.getCell(TABLES.books, id, 'level') === level) store.delCell(TABLES.books, id, 'level');
  else store.setCell(TABLES.books, id, 'level', level);
}

/** Removes a book with its highlights and reading days. */
export function removeBook(store: AnyStore, id: string): void {
  store.transaction(() => {
    store.delRow(TABLES.books, id);
    for (const [rowId, row] of Object.entries(store.getTable(TABLES.highlights)))
      if (row.bookId === id) store.delRow(TABLES.highlights, rowId);
    for (const [rowId, row] of Object.entries(store.getTable(TABLES.readDays))) if (row.bookId === id) store.delRow(TABLES.readDays, rowId);
  });
}

/** Marks or clears a day of reading a book. */
export function setReadDay(store: AnyStore, bookId: string, day: DayKey, read: boolean): void {
  const id = readDayId(bookId, day);
  // Partial, so minutes already logged stay.
  if (read) store.setPartialRow(TABLES.readDays, id, { bookId, day });
  else store.delRow(TABLES.readDays, id);
}

/**
 * Adds minutes of reading to a day; `bookId` is NO_BOOK when no book was named.
 * shortcut: minutes logged for the same book and day on two offline devices keep only the later total; give each device its own row if that ever matters.
 */
export function logReading(store: AnyStore, bookId: string, day: DayKey, minutes: number): void {
  const id = readDayId(bookId, day);
  const before = cleanReadMinutes(store.getCell(TABLES.readDays, id, 'minutes'));
  store.setRow(TABLES.readDays, id, { bookId, day, minutes: cleanReadMinutes(before + minutes) });
}

/** Takes back everything read on a day. */
export function clearReading(store: AnyStore, day: DayKey): void {
  store.transaction(() => {
    for (const [id, row] of Object.entries(store.getTable(TABLES.readDays))) if (row.day === day) store.delRow(TABLES.readDays, id);
  });
}

/** Keeps a highlight or a note from a book. Returns its id, or null when both are empty. */
export function addHighlight(store: AnyStore, bookId: string, day: DayKey, text: string, note: string, areaId: string): string | null {
  const row = { bookId, day, text: cleanHighlight(text), note: cleanHighlightNote(note), areaId };
  if (!row.text && !row.note) return null;
  const id = getUniqueId(12);
  store.transaction(() => {
    store.setRow(TABLES.highlights, id, row);
    setReadDay(store, bookId, day, true);
  });
  return id;
}

/** Ties a highlight to an aim by its period, or unties it with ''. */
export function setHighlightAim(store: AnyStore, id: string, period: string): void {
  if (!store.hasRow(TABLES.highlights, id)) return;
  if (period) store.setCell(TABLES.highlights, id, 'aim', period);
  else store.delCell(TABLES.highlights, id, 'aim', true);
}

/** Notes the answer to a recall question; see core/reading/recall.ts. */
export function markRecalled(store: AnyStore, id: string, seenOn: DayKey, step: number): void {
  if (store.hasRow(TABLES.highlights, id)) store.setPartialRow(TABLES.highlights, id, { seenOn, step });
}

export function removeHighlight(store: AnyStore, id: string): void {
  store.delRow(TABLES.highlights, id);
}

/**
 * Starts a gentle season from `from` to `to` ('' to keep it open until you end
 * it). Returns its id, or null when it would overlap a season already kept.
 */
export function startPause(store: AnyStore, from: DayKey, to: DayKey | '', reason: PauseReason, note: string): string | null {
  const row = { from, to: to && to >= from ? to : '', reason, note: cleanPauseNote(note) };
  if (!normalisePause('x', row)) return null;
  if (overlaps(tableToPauses(store.getTable(TABLES.pauses)), row.from, row.to)) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.pauses, id, row);
  return id;
}

/** Ends a season: it stops at yesterday so today counts again, or goes if it hadn't started. */
export function endPause(store: AnyStore, id: string, today: DayKey): void {
  const pause = normalisePause(id, store.getRow(TABLES.pauses, id));
  if (!pause) return;
  const end = endingFor(pause, today);
  if (end.remove) store.delRow(TABLES.pauses, id);
  else store.setCell(TABLES.pauses, id, 'to', end.to);
}

export function removePause(store: AnyStore, id: string): void {
  store.delRow(TABLES.pauses, id);
}

/** Shows or hides People. */
export function setPeopleOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.peopleOn, on);
}

/** Adds someone. Returns their id, or null without a name or past the limit. */
export function addPerson(store: AnyStore, name: string, every: TouchEvery, close: boolean, today: DayKey): string | null {
  const clean = cleanPersonName(name);
  if (!clean || store.getRowIds(TABLES.people).length >= MAX_PEOPLE) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.people, id, { name: clean, every, close, note: '', since: today });
  return id;
}

export function updatePerson(
  store: AnyStore,
  id: string,
  change: { name?: string; every?: TouchEvery; close?: boolean; note?: string },
): void {
  if (!store.hasRow(TABLES.people, id)) return;
  store.transaction(() => {
    if (change.name !== undefined) {
      const name = cleanPersonName(change.name);
      if (name) store.setCell(TABLES.people, id, 'name', name);
    }
    if (change.every !== undefined) store.setCell(TABLES.people, id, 'every', change.every);
    if (change.close !== undefined) store.setCell(TABLES.people, id, 'close', change.close);
    if (change.note !== undefined) store.setCell(TABLES.people, id, 'note', cleanPersonNote(change.note));
  });
}

/** Removes someone and the record of being in touch with them. */
export function removePerson(store: AnyStore, id: string): void {
  store.transaction(() => {
    store.delRow(TABLES.people, id);
    for (const [rowId, row] of Object.entries(store.getTable(TABLES.contacts)))
      if (row.personId === id) store.delRow(TABLES.contacts, rowId);
  });
}

/** Notes that you were in touch with someone. Returns the note's id. */
export function logContact(store: AnyStore, personId: string, day: DayKey, kind: ContactKind): string | null {
  if (!store.hasRow(TABLES.people, personId)) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.contacts, id, { personId, day, kind });
  return id;
}

export function removeContact(store: AnyStore, id: string): void {
  store.delRow(TABLES.contacts, id);
}
