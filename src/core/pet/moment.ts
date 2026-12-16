import { PET_STAGES, type PetStageId } from './stage';

/** What a check-in can be worth stopping for: the pet reaching a new stage, or the day's last habit. */
export type MomentKind = 'grew' | 'dayDone';

export interface DaySnapshot {
  done: number;
  due: number;
  stage: PetStageId;
}

const rank = (stage: PetStageId) => PET_STAGES.findIndex((s) => s.id === stage);

/**
 * The full-screen moment for a change, or null. Growing wins over a finished day. Only doing a
 * habit finishes the day: the last open one being archived or moved is nothing to cheer about.
 */
export function momentFor(before: DaySnapshot, now: DaySnapshot): MomentKind | null {
  if (rank(now.stage) > rank(before.stage)) return 'grew';
  const finished = now.due > 0 && now.done >= now.due;
  return finished && now.done > before.done && before.done < before.due ? 'dayDone' : null;
}
