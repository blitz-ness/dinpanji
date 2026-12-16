/**
 * Pet growth stages.
 *
 * The pet grows with the number of *active days*: days on which the user
 * checked in at least one habit. Days are never subtracted, so the pet can
 * pause but never shrink or die. The very first check-in hatches it, so there
 * is someone to meet on day one. The thresholds follow the plan: about 66
 * days to adulthood (Lally et al., 2009), with later stages for long-term use.
 */
export const PET_STAGES = [
  { id: 'seed', minActiveDays: 0 },
  { id: 'hatchling', minActiveDays: 1 },
  { id: 'sprout', minActiveDays: 21 },
  { id: 'young', minActiveDays: 66 },
  { id: 'adult', minActiveDays: 180 },
  { id: 'sage', minActiveDays: 365 },
] as const;

export type PetStageId = (typeof PET_STAGES)[number]['id'];

export interface PetStageProgress {
  stage: PetStageId;
  /** The next stage, or null once the pet is a sage. */
  next: PetStageId | null;
  /** Active days still needed for the next stage (0 at the last stage). */
  daysToNext: number;
  /** Progress through the current stage, from 0 to 1. */
  progress: number;
}

/** Returns the pet's stage for a count of active days. */
export function stageForActiveDays(activeDays: number): PetStageProgress {
  if (!Number.isFinite(activeDays) || activeDays < 0) {
    throw new RangeError(`activeDays must be a finite number >= 0, got ${activeDays}`);
  }
  const days = Math.floor(activeDays);

  let index = 0;
  for (let i = 0; i < PET_STAGES.length; i++) {
    if (days >= PET_STAGES[i]!.minActiveDays) index = i;
  }

  const current = PET_STAGES[index]!;
  const next = PET_STAGES[index + 1];
  if (!next) {
    return { stage: current.id, next: null, daysToNext: 0, progress: 1 };
  }

  const span = next.minActiveDays - current.minActiveDays;
  return {
    stage: current.id,
    next: next.id,
    daysToNext: next.minActiveDays - days,
    progress: (days - current.minActiveDays) / span,
  };
}
