/**
 * Watch and phone signals per day. Kept apart from the main store files so
 * only the screens and background readers that use them load them.
 */
import type { MergeableStore, Store } from 'tinybase';
import { useTable } from 'tinybase/ui-react';
import { useMemo } from 'react';

import { normaliseComputerDay, withComputers, type ComputerDay } from '@/core/computer/computer';
import { addDays, type DayKey } from '@/core/dates';
import { cleanSignal, normaliseSignals, type DaySignals, type SignalField } from '@/core/signals/signals';

import { TABLES } from './rows';

export function tableToSignals(table: Record<string, Record<string, unknown>>): DaySignals[] {
  const out: DaySignals[] = [];
  for (const [day, row] of Object.entries(table)) {
    const s = normaliseSignals(day, row);
    if (s) out.push(s);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

export function tableToComputerDays(table: Record<string, Record<string, unknown>>): ComputerDay[] {
  const out: ComputerDay[] = [];
  for (const [id, row] of Object.entries(table)) {
    const d = normaliseComputerDay(id, row);
    if (d) out.push(d);
  }
  return out;
}

/** Rows from every computer running the desktop companion. */
export function useComputerDays(): ComputerDay[] {
  const table = useTable(TABLES.computerUse);
  return useMemo(() => tableToComputerDays(table), [table]);
}

/** The day's signals from the watch and phone, with time at any computer folded in. */
export function useSignals(): DaySignals[] {
  const table = useTable(TABLES.signals);
  const computers = useComputerDays();
  return useMemo(() => withComputers(tableToSignals(table), computers), [table, computers]);
}

/** Writes the fields that were read; a field left out keeps its value. Rows older than 60 days are dropped. */
export function setSignals(
  store: Store | MergeableStore,
  readings: Map<DayKey, Partial<Record<SignalField, number>>>,
  today: DayKey,
): void {
  store.transaction(() => {
    for (const [day, fields] of readings) {
      for (const [field, value] of Object.entries(fields) as [SignalField, number][]) {
        const clean = cleanSignal(field, value);
        if (field === 'late' ? clean >= 0 : clean > 0) store.setCell(TABLES.signals, day, field, clean);
      }
    }
    const oldest = addDays(today, -60);
    for (const day of store.getRowIds(TABLES.signals)) if (day < oldest) store.delRow(TABLES.signals, day);
  });
}
