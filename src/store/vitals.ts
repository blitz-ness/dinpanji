/**
 * Health Connect readings per day. Kept apart from the main store files so
 * only the health screen and the background reader load them.
 */
import type { MergeableStore, Store } from 'tinybase';
import { useTable } from 'tinybase/ui-react';
import { useMemo } from 'react';

import { addDays, type DayKey } from '@/core/dates';
import { cleanVital, normaliseVitals, VITAL_KEEP_DAYS, type DayVitals, type VitalField } from '@/core/health/vitals';

import { TABLES } from './rows';

export function tableToVitals(table: Record<string, Record<string, unknown>>): DayVitals[] {
  const out: DayVitals[] = [];
  for (const [day, row] of Object.entries(table)) {
    const v = normaliseVitals(day, row);
    if (v) out.push(v);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

export function useVitals(): DayVitals[] {
  const table = useTable(TABLES.vitals);
  return useMemo(() => tableToVitals(table), [table]);
}

/**
 * Writes the fields that were read. A day that was read replaces what was
 * there, since totals for a recent day grow through the day; days not read
 * are left alone. Rows older than VITAL_KEEP_DAYS are dropped.
 */
export function setVitals(store: Store | MergeableStore, readings: Map<DayKey, Partial<Record<VitalField, number>>>, today: DayKey): void {
  store.transaction(() => {
    for (const [day, fields] of readings) {
      for (const [field, value] of Object.entries(fields) as [VitalField, number][]) {
        const clean = cleanVital(field, value);
        if (clean > 0) store.setCell(TABLES.vitals, day, field, clean);
      }
    }
    const oldest = addDays(today, -VITAL_KEEP_DAYS);
    for (const day of store.getRowIds(TABLES.vitals)) if (day < oldest) store.delRow(TABLES.vitals, day);
  });
}
