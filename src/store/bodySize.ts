/**
 * Height and weight, both optional, as one synced value holding JSON. Kept
 * apart from the main store files so only the health screen loads it.
 */
import type { MergeableStore, Store } from 'tinybase';
import { useValue } from 'tinybase/ui-react';
import { useMemo } from 'react';

import { normaliseBodySize, parseBodySize, type BodySize } from '@/core/wellbeing/checkup';

import { VALUES } from './rows';

export function useBodySize(): BodySize {
  const raw = useValue(VALUES.bodySize);
  return useMemo(() => parseBodySize(raw), [raw]);
}

/** Saves height and weight; clearing both removes the value. */
export function setBodySize(store: Store | MergeableStore, size: BodySize): void {
  const clean = normaliseBodySize(size);
  if (clean.height === 0 && clean.weight === 0) store.delValue(VALUES.bodySize);
  else store.setValue(VALUES.bodySize, JSON.stringify(clean));
}
