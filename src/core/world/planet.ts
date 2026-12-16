/**
 * The pet's planet. Each of today's habits has its own spot on it: a seedling until it is done,
 * then a tree. The planet turns to bring the next habit beside the pet. See ADR 59.
 */

/** More than this would crowd the planet; the rest are still in the list under it. */
export const MAX_SPOTS = 12;
/** Degrees between neighbours while there is room, so one habit is in view at a time. */
const ROOMY = 50;

export interface Spot {
  id: string;
  /** Degrees clockwise from the top, before the planet turns. */
  angle: number;
}

/** Where each habit stands, in the order given. With too many, the ones around `nextId` are kept. */
export function spotsFor(ids: readonly string[], nextId: string | null): Spot[] {
  const at = Math.max(0, nextId === null ? 0 : ids.indexOf(nextId));
  const from = Math.max(0, Math.min(at - MAX_SPOTS / 2, ids.length - MAX_SPOTS));
  const shown = ids.slice(from, from + MAX_SPOTS);
  const step = Math.min(ROOMY, 360 / Math.max(1, shown.length));
  return shown.map((id, i) => ({ id, angle: i * step }));
}

/** The turn that brings `angle` to `stop`, going the short way round from the turn it has now. */
export function turnTo(now: number, angle: number, stop: number): number {
  const way = (((stop - angle - now) % 360) + 540) % 360;
  return now + way - 180;
}
