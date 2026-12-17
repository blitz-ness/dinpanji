import { useSyncExternalStore, type ComponentRef } from 'react';
import type { View } from 'react-native';

import type { SpotId } from '@/core/guide/guide';

/** A view on the screen, as a ref gives it. */
export type Seen = ComponentRef<typeof View>;

export type Guide = 'intro' | 'tour' | null;

let open: Guide = null;
const watchers = new Set<() => void>();

/** Opens the intro or the tour from anywhere, or closes it with null. GuideHost draws it. */
export function setGuide(next: Guide): void {
  open = next;
  watchers.forEach((tell) => tell());
}

export function useGuide(): Guide {
  return useSyncExternalStore(
    (tell) => {
      watchers.add(tell);
      return () => watchers.delete(tell);
    },
    () => open,
    () => null,
  );
}

const views = new Map<SpotId, Seen>();

export function setSpot(id: SpotId, view: Seen | null): void {
  if (view) views.set(id, view);
  else views.delete(id);
}

export function spotView(id: SpotId): Seen | undefined {
  return views.get(id);
}
