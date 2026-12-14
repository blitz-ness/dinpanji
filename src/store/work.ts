/**
 * Work load per day, from the calendar, work apps on the phone and the
 * computer companion. Kept apart from the main store files so only the
 * screens and readers that use it load it.
 */
import type { MergeableStore, Store } from 'tinybase';
import { useTable, useValue } from 'tinybase/ui-react';
import { useMemo } from 'react';

import {
  combineWork,
  isAppKind,
  meetingBounds,
  normaliseMeetings,
  normaliseWorkHours,
  normaliseWorkUse,
  workRowId,
  WORK_KEEP_DAYS,
  type AppKind,
  type CalendarEvent,
  type Meetings,
  type MeetingsRow,
  type WorkDay,
  type WorkHours,
  type WorkUse,
  type WorkUseRow,
} from '@/core/balance/work';
import { addDays, type DayKey } from '@/core/dates';

import { TABLES, VALUES } from './rows';

type AnyStore = Store | MergeableStore;
type Table = Record<string, Record<string, unknown>>;

export function tableToWorkUse(table: Table): WorkUseRow[] {
  return Object.entries(table).flatMap(([id, row]) => normaliseWorkUse(id, row) ?? []);
}

export function tableToMeetings(table: Table): MeetingsRow[] {
  return Object.entries(table).flatMap(([id, row]) => normaliseMeetings(id, row) ?? []);
}

export function tableToAppKinds(table: Table): Map<string, AppKind> {
  const out = new Map<string, AppKind>();
  for (const [app, row] of Object.entries(table)) if (isAppKind(row.kind)) out.set(app, row.kind);
  return out;
}

export function useBalanceOn(): boolean {
  return useValue(VALUES.balanceOn) === true;
}

export function useWorkHours(): WorkHours {
  const raw = useValue(VALUES.workHours);
  return useMemo(() => normaliseWorkHours(raw), [raw]);
}

export function useAppKinds(): Map<string, AppKind> {
  const table = useTable(TABLES.workApps);
  return useMemo(() => tableToAppKinds(table), [table]);
}

/** Each day's work picture across every device, oldest first; days ahead come from the calendar alone. */
export function useWorkDays(): WorkDay[] {
  const apps = useTable(TABLES.workUse);
  const meetings = useTable(TABLES.meetings);
  return useMemo(() => combineWork(tableToWorkUse(apps), tableToMeetings(meetings)), [apps, meetings]);
}

export function setBalanceOn(store: AnyStore, on: boolean): void {
  store.setValue(VALUES.balanceOn, on);
}

export function setWorkHours(store: AnyStore, hours: WorkHours): void {
  store.setValue(VALUES.workHours, JSON.stringify(hours));
}

export function setAppKind(store: AnyStore, app: string, kind: AppKind | null, label = ''): void {
  if (kind === null) store.delRow(TABLES.workApps, app);
  else store.setRow(TABLES.workApps, app, { kind, label: label.slice(0, 60) });
}

function setChanged(store: AnyStore, table: string, id: string, row: Record<string, number>): void {
  for (const [cell, value] of Object.entries(row)) if (store.getCell(table, id, cell) !== value) store.setCell(table, id, cell, value);
}

function prune(store: AnyStore, table: string, device: string, oldest: DayKey): void {
  for (const id of store.getRowIds(table)) {
    const bar = id.lastIndexOf('|');
    if (id.slice(0, bar) === device && id.slice(bar + 1) < oldest) store.delRow(table, id);
  }
}

/** Writes this device's work-app minutes for the days read; cells that didn't change are left alone. */
export function writeWorkUse(store: AnyStore, device: string, use: Map<DayKey, WorkUse>, today: DayKey): void {
  store.transaction(() => {
    for (const [day, u] of use) setChanged(store, TABLES.workUse, workRowId(device, day), { ...u });
    prune(store, TABLES.workUse, device, addDays(today, -WORK_KEEP_DAYS));
  });
}

/**
 * Writes this device's meetings for the days read, past and ahead. A day
 * read with no meetings is written as zero, so a meeting moved off a day
 * leaves it.
 */
export function writeMeetings(
  store: AnyStore,
  device: string,
  meetings: Map<DayKey, Meetings>,
  events: readonly CalendarEvent[],
  today: DayKey,
): void {
  store.transaction(() => {
    for (const [day, m] of meetings) setChanged(store, TABLES.meetings, workRowId(device, day), { ...m, ...meetingBounds(events, day) });
    prune(store, TABLES.meetings, device, addDays(today, -WORK_KEEP_DAYS));
  });
}

/** Removes every work row this device wrote, when the person turns a source off. */
export function clearWorkRows(store: AnyStore, device: string, table: 'workUse' | 'meetings'): void {
  store.transaction(() => {
    for (const id of store.getRowIds(TABLES[table])) if (id.slice(0, id.lastIndexOf('|')) === device) store.delRow(TABLES[table], id);
  });
}
