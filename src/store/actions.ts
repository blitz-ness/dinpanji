/**
 * Every change to the data goes through these functions. Each device only
 * ever adds to or changes its own check-in rows, so changes made on two
 * devices at once merge without losing either.
 */
import { getUniqueId } from 'tinybase/common';
import type { MergeableStore, Store } from 'tinybase';

import type { DayKey } from '@/core/dates';
import { applyDelta, type CheckInChange } from '@/core/habits/checkin';
import type { WeekReview } from '@/core/habits/review';
import type { Habit } from '@/core/habits/types';
import { normalisePetColor, normalisePetName, type PetColor } from '@/core/pet/pet';

import { TABLES, VALUES, checkInId, habitToRow, restId, reviewToRow } from './rows';

type AnyStore = Store | MergeableStore;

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

/** Deletes a habit and all of its history. Archiving is the gentler choice. */
export function deleteHabit(store: AnyStore, habitId: string): void {
  store.transaction(() => {
    store.delRow(TABLES.habits, habitId);
    for (const table of [TABLES.checkIns, TABLES.rests]) {
      for (const [rowId, row] of Object.entries(store.getTable(table))) {
        if (row.habitId === habitId) store.delRow(table, rowId);
      }
    }
  });
}

function rowsForDay(store: AnyStore, habitId: string, day: DayKey) {
  return Object.entries(store.getTable(TABLES.checkIns)).filter(
    ([, row]) => row.habitId === habitId && row.day === day,
  );
}

/** Adds `delta` to the day (negative takes away), never going below zero. */
export function changeAmount(
  store: AnyStore,
  habitId: string,
  day: DayKey,
  device: string,
  delta: number,
  now: number,
): void {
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

export function applyCheckIn(
  store: AnyStore,
  habitId: string,
  day: DayKey,
  device: string,
  change: CheckInChange,
  now: number,
): void {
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

/** Saves a finished weekly review. Doing the review again for the same week replaces it. */
export function saveReview(store: AnyStore, review: WeekReview): void {
  store.setRow(TABLES.reviews, review.weekStart, reviewToRow(review));
}
