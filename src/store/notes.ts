/**
 * Actions and hooks for the book notes and the dopamine reset. They live
 * apart from the main store files so that only the screens that use them
 * load them.
 */
import type { MergeableStore, Store } from 'tinybase';
import { getUniqueId } from 'tinybase/common';
import { useTable } from 'tinybase/ui-react';
import { useMemo } from 'react';

import { addDays, startOfWeek, type DayKey } from '@/core/dates';
import {
  cleanNoteText,
  isValueKey,
  dateOfWeek,
  MAX_FRICTIONS,
  MAX_PLAYED,
  MAX_VALUES,
  singleId,
  type EnergySide,
  type IkigaiPart,
  type Note,
  type NoteKind,
  type ValueKey,
  type WorrySide,
  type OneLine,
} from '@/core/notes/notes';
import { cleanBarrier, lastDay, normaliseReset, type ResetLength, type Stimulus } from '@/core/reset/reset';

import { TABLES, noteToRow, tableToNotes, tableToResets } from './rows';

type AnyStore = Store | MergeableStore;

export function useNotes(): Note[] {
  const table = useTable(TABLES.notes);
  return useMemo(() => tableToNotes(table), [table]);
}

export function useResets() {
  const table = useTable(TABLES.resets);
  return useMemo(() => tableToResets(table), [table]);
}

function addNote(store: AnyStore, kind: NoteKind, day: DayKey, text: string, tag = ''): string | null {
  const clean = cleanNoteText(kind, text);
  if (!clean) return null;
  const id = getUniqueId(12);
  store.setRow(TABLES.notes, id, noteToRow({ id, kind, day, text: clean, tag, done: false }));
  return id;
}

/** Writes one ikigai answer; an empty answer removes it. */
export function setIkigai(store: AnyStore, part: IkigaiPart, text: string, today: DayKey): void {
  const id = singleId('ikigai', part)!;
  const clean = cleanNoteText('ikigai', text);
  if (!clean) store.delRow(TABLES.notes, id);
  else store.setRow(TABLES.notes, id, noteToRow({ id, kind: 'ikigai', day: today, text: clean, tag: part, done: false }));
}

/** Turns a value on or off. No more than MAX_VALUES: picking fewer is the point. */
export function toggleValue(store: AnyStore, key: ValueKey, today: DayKey): boolean {
  if (!isValueKey(key)) return false;
  const id = singleId('value', key)!;
  if (store.hasRow(TABLES.notes, id)) {
    store.delRow(TABLES.notes, id);
    return true;
  }
  const count = Object.values(store.getTable(TABLES.notes)).filter((r) => r.kind === 'value').length;
  if (count >= MAX_VALUES) return false;
  store.setRow(TABLES.notes, id, noteToRow({ id, kind: 'value', day: today, text: '', tag: key, done: false }));
  return true;
}

export function addFriction(store: AnyStore, text: string, today: DayKey): string | null {
  const open = Object.values(store.getTable(TABLES.notes)).filter((r) => r.kind === 'friction' && r.done !== true).length;
  return open >= MAX_FRICTIONS ? null : addNote(store, 'friction', today, text);
}

export const addWin = (store: AnyStore, text: string, today: DayKey) => addNote(store, 'win', today, text);
export const addWorry = (store: AnyStore, text: string, side: WorrySide, today: DayKey) => addNote(store, 'worry', today, text, side);
export const addEnergy = (store: AnyStore, text: string, side: EnergySide, today: DayKey) => addNote(store, 'energy', today, text, side);

/** A friction fixed, or a worry acted on or let go; again to undo. */
export function toggleNoteDone(store: AnyStore, id: string): void {
  if (store.hasRow(TABLES.notes, id)) store.setCell(TABLES.notes, id, 'done', store.getCell(TABLES.notes, id, 'done') !== true);
}

export function removeNote(store: AnyStore, id: string): void {
  store.delRow(TABLES.notes, id);
}

/** The look back at a season that has ended; an empty answer removes it. */
export function setSeasonLookBack(store: AnyStore, seasonKey: string, text: string, today: DayKey): void {
  const id = singleId('season', seasonKey)!;
  const clean = cleanNoteText('season', text);
  if (!clean) store.delRow(TABLES.notes, id);
  else store.setRow(TABLES.notes, id, noteToRow({ id, kind: 'season', day: today, text: clean, tag: seasonKey, done: false }));
}

/** This year's one hard challenge; an empty text removes it. */
export function setChallenge(store: AnyStore, year: string, text: string, today: DayKey): void {
  const id = singleId('challenge', year)!;
  const clean = cleanNoteText('challenge', text);
  if (!clean) store.delRow(TABLES.notes, id);
  else
    store.setRow(
      TABLES.notes,
      id,
      noteToRow({ id, kind: 'challenge', day: today, text: clean, tag: year, done: store.getCell(TABLES.notes, id, 'done') === true }),
    );
}

/** What is enough for you, what you want to do at 80, who you are becoming or what you play; an empty text removes it. */
export function setOneLine(store: AnyStore, kind: OneLine, text: string, today: DayKey): void {
  const clean = cleanNoteText(kind, text);
  if (!clean) store.delRow(TABLES.notes, kind);
  else store.setRow(TABLES.notes, kind, noteToRow({ id: kind, kind, day: today, text: clean, tag: '', done: false }));
}

/** This week's outing alone; an empty text removes it. */
export function setWeekDate(store: AnyStore, text: string, today: DayKey, weekStart: number): void {
  const old = dateOfWeek(tableToNotes(store.getTable(TABLES.notes)), today, weekStart);
  const tag = old?.tag ?? startOfWeek(today, weekStart);
  const id = singleId('date', tag)!;
  const clean = cleanNoteText('date', text);
  if (!clean) store.delRow(TABLES.notes, id);
  else store.setRow(TABLES.notes, id, noteToRow({ id, kind: 'date', day: today, text: clean, tag, done: old?.done ?? false }));
}

/** Adds minutes of play to the day, or with `minutes` 0 clears it. */
export function addPlayed(store: AnyStore, day: DayKey, minutes: number): void {
  const id = singleId('played', '', day)!;
  if (minutes === 0) {
    store.delRow(TABLES.notes, id);
    return;
  }
  if (!Number.isInteger(minutes) || minutes < 0) return;
  const before = Number(store.getCell(TABLES.notes, id, 'tag') ?? 0) || 0;
  const tag = String(Math.min(MAX_PLAYED, before + minutes));
  store.setRow(TABLES.notes, id, noteToRow({ id, kind: 'played', day, text: '', tag, done: false }));
}

/** How strong the pull was today, 1 to 5. */
export function setCraving(store: AnyStore, day: DayKey, level: number): void {
  if (!Number.isInteger(level) || level < 1 || level > 5) return;
  const id = singleId('craving', '', day)!;
  store.setRow(TABLES.notes, id, noteToRow({ id, kind: 'craving', day, text: '', tag: String(level), done: false }));
}

/** Starts a reset today or tomorrow. Returns null when one is already running then. */
export function startReset(
  store: AnyStore,
  from: DayKey,
  days: ResetLength,
  stimuli: Stimulus[],
  barrier: string,
  today: DayKey,
): string | null {
  if (from < today || from > addDays(today, 1)) return null;
  for (const [id, row] of Object.entries(store.getTable(TABLES.resets))) {
    const r = normaliseReset(id, row);
    if (r && r.from <= addDays(from, days - 1) && from <= lastDay(r)) return null;
  }
  const id = getUniqueId(12);
  const row = { from, days, stimuli: stimuli.join(','), barrier: cleanBarrier(barrier), stopped: '' };
  if (!normaliseReset(id, row)) return null;
  store.setRow(TABLES.resets, id, row);
  return id;
}

/** Ends a reset early, on the day before today; one that hasn't begun is removed. */
export function stopReset(store: AnyStore, id: string, today: DayKey): void {
  const r = normaliseReset(id, store.getRow(TABLES.resets, id));
  if (!r) return;
  if (r.from >= today) store.delRow(TABLES.resets, id);
  else store.setCell(TABLES.resets, id, 'stopped', addDays(today, -1));
}
