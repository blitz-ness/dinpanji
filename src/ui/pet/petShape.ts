import type { PetStageId } from '@/core/pet';

/** Everything is drawn in a 200 by 200 box, with the pet standing on this line. */
export const GROUND = 184;

/** Half the body's width and height at each stage: it gets taller and surer as it grows. */
const SIZE: Record<PetStageId, { w: number; h: number }> = {
  seed: { w: 46, h: 52 },
  hatchling: { w: 50, h: 47 },
  sprout: { w: 53, h: 54 },
  young: { w: 56, h: 60 },
  adult: { w: 59, h: 65 },
  sage: { w: 61, h: 66 },
};

export interface PetShape {
  stage: PetStageId;
  w: number;
  h: number;
  top: number;
  eyeY: number;
  eyeGap: number;
  eyeR: number;
  mouthY: number;
  armY: number;
}

export function shapeFor(stage: PetStageId): PetShape {
  const { w, h } = SIZE[stage];
  const top = GROUND - h * 2;
  const eyeR = w * (stage === 'seed' ? 0.2 : stage === 'hatchling' ? 0.27 : 0.25);
  const eyeY = stage === 'seed' ? GROUND - h * 0.95 : top + h * 0.7;
  return { stage, w, h, top, eyeY, eyeGap: w * 0.36, eyeR, mouthY: eyeY + eyeR * 0.85 + w * 0.07, armY: top + h * 1.08 };
}
