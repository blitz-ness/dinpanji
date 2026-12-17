/**
 * Saves an import plan into your data. It only ever adds: a habit matched to
 * one of yours, or with the same name, takes the imported days, a day you already have
 * keeps yours, and importing the same file twice changes nothing the second
 * time. Imported days are written as this device's check-ins, so they sync
 * like any other.
 */
import { MAX_VALUES } from '@/core/notes/notes';
import { getUniqueId } from 'tinybase/common';
import type { MergeableStore, Row, Store } from 'tinybase';

import { cleanVo2 } from '@/core/body/body';
import { sortAreas } from '@/core/compass/compass';
import { minDay, type DayKey } from '@/core/dates';
import { normaliseHabit } from '@/core/habits/habit';
import { normaliseUrge, urgeId } from '@/core/habits/urges';
import type { Habit } from '@/core/habits/types';
import { fitAmount, type ImportedHabit, type ImportPlan } from '@/core/import';
import { overlaps } from '@/core/pause/pause';
import { NO_BOOK } from '@/core/reading/reading';

import { addArea, linkHabitArea, setBirthYear, setVo2Goal } from './actions';
import {
  TABLES,
  VALUES,
  aimToRow,
  attentionToRow,
  checkInId,
  dailyToRow,
  dayLogToRow,
  distractionToRow,
  habitToRow,
  moveToRow,
  planItemToRow,
  reflectionToRow,
  restId,
  reviewToRow,
  sessionToRow,
  tableToAreas,
  tableToHabits,
  undoneToRow,
  moneyMonthToRow,
  bookToRow,
  highlightToRow,
  pauseToRow,
  personToRow,
  contactToRow,
  tableToPauses,
  noteToRow,
  resetToRow,
  urgeToRow,
} from './rows';

type AnyStore = Store | MergeableStore;

export interface ImportResult {
  habitsAdded: number;
  habitsMatched: number;
  daysAdded: number;
  /** Days you already had, or days after today. */
  daysSkipped: number;
  restsAdded: number;
  reviewsAdded: number;
  focusAdded: number;
  urgesAdded: number;
  dailiesAdded: number;
  dayLogsAdded: number;
  areasAdded: number;
  aimsAdded: number;
  planItemsAdded: number;
  movesAdded: number;
  /** Check-in-style days, distraction notes, evening answers and undone items. */
  mindAdded: number;
  /** Money look-backs, books, highlights and reading days. */
  booksAdded: number;
  /** Gentle seasons, people and times in touch. */
  peopleAdded: number;
  /** Book notes and dopamine resets. */
  notesAdded: number;
}

/** Imported habit names in lower case, and the id of your habit each joins. An empty id makes a new habit. */
export type ImportTargets = ReadonlyMap<string, string>;

export function importPlan(
  store: AnyStore,
  plan: ImportPlan,
  device: string,
  now: number,
  today: DayKey,
  targets: ImportTargets = new Map(),
): ImportResult {
  const result: ImportResult = {
    habitsAdded: 0,
    habitsMatched: 0,
    daysAdded: 0,
    daysSkipped: 0,
    restsAdded: 0,
    reviewsAdded: 0,
    focusAdded: 0,
    urgesAdded: 0,
    dailiesAdded: 0,
    dayLogsAdded: 0,
    areasAdded: 0,
    aimsAdded: 0,
    planItemsAdded: 0,
    movesAdded: 0,
    mindAdded: 0,
    booksAdded: 0,
    peopleAdded: 0,
    notesAdded: 0,
  };
  const firstDay = new Map<string, DayKey>();
  for (const item of [...plan.days, ...plan.rests]) {
    if (item.day > today) continue;
    const key = item.habit.toLowerCase();
    firstDay.set(key, minDay(firstDay.get(key) ?? item.day, item.day));
  }

  store.transaction(() => {
    const mine = tableToHabits(store.getTable(TABLES.habits), today);
    const existing = new Map(mine.map((h) => [h.name.toLowerCase(), h]));
    const byId = new Map(mine.map((h) => [h.id, h]));
    const starts = new Map(mine.map((h) => [h.id, h.startDay]));
    /** How to read the amounts of a habit that joins one of yours. */
    const joined = new Map<string, { from: ImportedHabit; to: Habit }>();
    const added: { id: string; instead: string }[] = [];
    const orders = Object.values(store.getTable(TABLES.habits))
      .map((row) => row.order)
      .filter((o): o is number => typeof o === 'number');
    let order = orders.length > 0 ? Math.max(...orders) + 1 : 0;
    const ids = new Map<string, string>();

    for (const habit of plan.habits) {
      const key = habit.name.toLowerCase();
      const first = firstDay.get(key);
      const target = targets.get(key);
      const found = target === undefined ? existing.get(key) : byId.get(target);
      if (found) {
        ids.set(key, found.id);
        joined.set(key, { from: habit, to: found });
        result.habitsMatched += 1;
        if (first && first < (starts.get(found.id) ?? found.startDay)) {
          store.setCell(TABLES.habits, found.id, 'startDay', first);
          starts.set(found.id, first);
        }
        continue;
      }
      const id = getUniqueId(12);
      const fromFile = typeof habit.details?.startDay === 'string' ? (habit.details.startDay as DayKey) : undefined;
      const startDay = minDay(minDay(first ?? today, fromFile ?? today), today);
      const { id: _id, ...fields } = normaliseHabit(
        id,
        {
          ...habit.details,
          name: habit.name,
          kind: habit.kind,
          target: habit.target,
          unit: habit.unit,
          archived: habit.archived,
          startDay,
          order,
        },
        today,
      );
      store.setRow(TABLES.habits, id, habitToRow(fields));
      if (fields.insteadId) added.push({ id, instead: fields.insteadId.toLowerCase() });
      ids.set(key, id);
      order += 1;
      result.habitsAdded += 1;
    }

    // The file names the replacement; here it becomes the id it got.
    for (const { id, instead } of added) {
      const insteadId = ids.get(instead);
      if (insteadId && insteadId !== id) store.setCell(TABLES.habits, id, 'insteadId', insteadId);
      else store.delCell(TABLES.habits, id, 'insteadId', true);
    }

    const had = new Set<string>();
    for (const row of Object.values(store.getTable(TABLES.checkIns))) had.add(`${String(row.habitId)}|${String(row.day)}`);

    for (const day of plan.days) {
      const key = day.habit.toLowerCase();
      const habitId = ids.get(key);
      if (!habitId || day.day > today || had.has(`${habitId}|${day.day}`)) {
        result.daysSkipped += 1;
        continue;
      }
      const match = joined.get(key);
      const { amount, tiny } = match ? fitAmount(day, match.from, match.to) : day;
      if (amount <= 0 && !tiny) continue;
      store.setRow(TABLES.checkIns, checkInId(habitId, day.day, device), {
        habitId,
        day: day.day,
        device,
        amount,
        tiny,
        at: now,
      });
      had.add(`${habitId}|${day.day}`);
      result.daysAdded += 1;
    }

    for (const rest of plan.rests) {
      const habitId = ids.get(rest.habit.toLowerCase());
      if (!habitId || rest.day > today) continue;
      const id = restId(habitId, rest.day);
      if (store.hasRow(TABLES.rests, id)) continue;
      store.setRow(TABLES.rests, id, { habitId, day: rest.day });
      result.restsAdded += 1;
    }

    for (const review of plan.reviews) {
      if (store.hasRow(TABLES.reviews, review.weekStart)) continue;
      store.setRow(TABLES.reviews, review.weekStart, reviewToRow(review));
      result.reviewsAdded += 1;
    }

    // Focus sessions keep their own ids. Their minutes are already in the imported days.
    for (const focus of plan.focus) {
      if (focus.day > today) continue;
      const id = `${focus.device}|${focus.start}`;
      if (store.hasRow(TABLES.focus, id)) continue;
      const habitId = focus.habit ? (ids.get(focus.habit.toLowerCase()) ?? '') : '';
      store.setRow(TABLES.focus, id, sessionToRow({ ...focus, id, habitId }));
      result.focusAdded += 1;
    }

    // Urges and slips keep their own ids. The imported days already show which days were held back.
    for (const item of plan.urges) {
      if (item.day > today) continue;
      const id = urgeId(item.device, item.at);
      const habitId = ids.get(item.habit.toLowerCase());
      if (!habitId || store.hasRow(TABLES.urges, id)) continue;
      const urge = normaliseUrge(id, { ...item, habitId });
      if (!urge) continue;
      store.setRow(TABLES.urges, id, urgeToRow(urge));
      result.urgesAdded += 1;
    }

    // A day that already has a one thing keeps it.
    for (const item of plan.dailies) {
      if (item.day > today || store.hasRow(TABLES.daily, item.day)) continue;
      store.setRow(TABLES.daily, item.day, dailyToRow(item));
      result.dailiesAdded += 1;
    }

    // A day that already has a check-in keeps it.
    for (const log of plan.dayLogs) {
      if (log.day > today || store.hasRow(TABLES.daylog, log.day)) continue;
      store.setRow(TABLES.daylog, log.day, dayLogToRow(log));
      result.dayLogsAdded += 1;
    }

    // Areas join by name; new ones are added while there is room for six.
    const areaIds = new Map<string, string>();
    const byName = new Map(tableToAreas(store.getTable(TABLES.areas)).map((a) => [a.name.toLowerCase(), a.id]));
    for (const area of sortAreas(plan.lifeAreas)) {
      const found = byName.get(area.name.toLowerCase());
      if (found) {
        areaIds.set(area.id, found);
        continue;
      }
      const id = addArea(store, area.name, area.emoji);
      if (!id) continue;
      byName.set(area.name.toLowerCase(), id);
      areaIds.set(area.id, id);
      result.areasAdded += 1;
    }

    // A year or quarter that already has an aim keeps it.
    for (const aim of plan.aims) {
      if (store.hasRow(TABLES.aims, aim.period)) continue;
      store.setRow(TABLES.aims, aim.period, aimToRow({ ...aim, areaId: areaIds.get(aim.areaId) ?? '' }));
      result.aimsAdded += 1;
    }

    // Tasks keep their id, so importing the same file twice adds them once.
    for (const item of plan.planItems) {
      if (store.hasRow(TABLES.plan, item.id)) continue;
      store.setRow(TABLES.plan, item.id, planItemToRow({ ...item, areaId: areaIds.get(item.areaId) ?? '' }));
      result.planItemsAdded += 1;
    }

    // Movement keeps its id too. A day from Health that is already here keeps this device's reading.
    for (const move of plan.moves) {
      if (move.day > today || store.hasRow(TABLES.moves, move.id)) continue;
      store.setRow(TABLES.moves, move.id, moveToRow(move));
      result.movesAdded += 1;
    }
    for (const day of plan.bodyRests) if (day <= today) store.setRow(TABLES.restDays, day, { day });

    // A day or an answer you already have keeps yours; notes keep their ids.
    const addRow = (table: string, id: string, row: Row) => {
      if (store.hasRow(table, id)) return;
      store.setRow(table, id, row);
      result.mindAdded += 1;
    };
    for (const day of plan.attention) if (day.day <= today) addRow(TABLES.attention, day.day, attentionToRow(day));
    for (const d of plan.distractions) if (d.day <= today) addRow(TABLES.distractions, d.id, distractionToRow(d));
    for (const r of plan.reflections) if (r.day <= today) addRow(TABLES.reflections, r.day, reflectionToRow(r));
    for (const u of plan.undone) addRow(TABLES.undone, u.id, undoneToRow(u));
    if (plan.birthYear > 0 && !store.hasValue(VALUES.birthYear)) setBirthYear(store, plan.birthYear, today);
    if (plan.vo2Goal > 0 && !cleanVo2(store.getValue(VALUES.vo2Goal))) setVo2Goal(store, plan.vo2Goal);

    // Money look-backs and books are the same: yours stay, the file's fill the gaps.
    const addBookRow = (table: string, id: string, row: Row) => {
      if (store.hasRow(table, id)) return;
      store.setRow(table, id, row);
      result.booksAdded += 1;
    };
    for (const m of plan.moneyMonths) addBookRow(TABLES.moneyMonths, m.month, moneyMonthToRow(m));
    const bookIds = new Set(plan.books.map((b) => b.id));
    for (const b of plan.books) addBookRow(TABLES.books, b.id, bookToRow(b));
    for (const h of plan.highlights) {
      if (!bookIds.has(h.bookId) && !store.hasRow(TABLES.books, h.bookId)) continue;
      addBookRow(TABLES.highlights, h.id, highlightToRow({ ...h, areaId: areaIds.get(h.areaId) ?? '' }));
    }
    for (const d of plan.readDays) {
      if (d.day > today || (d.bookId !== NO_BOOK && !bookIds.has(d.bookId) && !store.hasRow(TABLES.books, d.bookId))) continue;
      const id = `${d.bookId}|${d.day}`;
      if (!store.hasRow(TABLES.readDays, id)) store.setRow(TABLES.readDays, id, { ...d });
    }

    // Seasons and people are the same: yours stay, the file's fill the gaps.
    const addPeopleRow = (table: string, id: string, row: Row) => {
      if (store.hasRow(table, id)) return;
      store.setRow(table, id, row);
      result.peopleAdded += 1;
    };
    const kept = tableToPauses(store.getTable(TABLES.pauses));
    for (const p of plan.pauses) {
      // A season that overlaps one of yours is left out, so a day is never in two.
      if (store.hasRow(TABLES.pauses, p.id) || overlaps(kept, p.from, p.to)) continue;
      addPeopleRow(TABLES.pauses, p.id, pauseToRow(p));
      kept.push(p);
    }
    const personIds = new Set(plan.people.map((p) => p.id));
    for (const p of plan.people) addPeopleRow(TABLES.people, p.id, personToRow(p));
    for (const c of plan.contacts) {
      if (c.day > today || (!personIds.has(c.personId) && !store.hasRow(TABLES.people, c.personId))) continue;
      addPeopleRow(TABLES.contacts, c.id, contactToRow(c));
    }

    // Notes and resets: yours stay, the file's fill the gaps. A value past the
    // limit of five is left out, so the choice stays small.
    let values = Object.values(store.getTable(TABLES.notes)).filter((r) => r.kind === 'value').length;
    for (const n of plan.notes) {
      if (n.day > today || store.hasRow(TABLES.notes, n.id)) continue;
      if (n.kind === 'value') {
        if (values >= MAX_VALUES) continue;
        values += 1;
      }
      store.setRow(TABLES.notes, n.id, noteToRow(n));
      result.notesAdded += 1;
    }
    for (const r of plan.resets) {
      if (r.from > today || store.hasRow(TABLES.resets, r.id)) continue;
      store.setRow(TABLES.resets, r.id, resetToRow(r));
      result.notesAdded += 1;
    }

    // A habit that already serves an area keeps it.
    for (const link of plan.habitAreas) {
      const habitId = ids.get(link.habit.toLowerCase());
      const areaId = areaIds.get(link.areaId);
      if (habitId && areaId && !store.hasRow(TABLES.habitAreas, habitId)) linkHabitArea(store, habitId, areaId);
    }
  });

  return result;
}
