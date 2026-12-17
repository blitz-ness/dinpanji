/**
 * What the Life keeper found: the area to ask about now, and when each is asked about. Kept apart
 * from the keeper, which loads after the first paint, so Today and Life can read it without its code.
 */
import { useSyncExternalStore } from 'react';

import type { LifeKey } from '@/core/reminders/life';

export interface LifeNow {
  /** The area that fits this moment and still waits for something today. */
  ask: LifeKey | null;
  /** Today's best minute for every area that is on, and whether it comes from the person's own days. */
  times: readonly { key: LifeKey; minute: number; learned: boolean }[];
}

export const NOTHING: LifeNow = { ask: null, times: [] };

let current = NOTHING;
const listeners = new Set<() => void>();

export function publishLife(next: LifeNow): void {
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  listeners.forEach((run) => run());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useLifeNow(): LifeNow {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => NOTHING,
  );
}

/** The area a question belongs to; attention has two questions. */
export function lifeArea(key: LifeKey): Exclude<LifeKey, 'intention'> {
  return key === 'intention' ? 'attention' : key;
}

const HREFS = {
  dayLog: '/daylog',
  plan: '/plan',
  body: '/body',
  attention: '/attention',
  reading: '/reading',
  people: '/people',
  reflect: '/reflect',
  money: '/money',
  compass: '/compass',
  balance: '/balance',
} as const;

/** The page where it is logged. */
export function lifeHref(key: LifeKey) {
  return HREFS[lifeArea(key)];
}
