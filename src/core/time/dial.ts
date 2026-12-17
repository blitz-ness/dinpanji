/**
 * The round minute dial: sixty minutes to a turn, like a clock. It works on the whole value in minutes, so turning past the top moves on to the next
 * hour when there is one, and stops at the ends when there is not.
 */
export interface DialLimits {
  min: number;
  max: number;
}

const keep = (value: number, { min, max }: DialLimits) => Math.min(max, Math.max(min, Math.round(value)));

/** The minute a finger points at, from its distance to the middle. 0 is the top. */
export function minuteAt(dx: number, dy: number): number {
  return (Math.round((Math.atan2(dx, -dy) / (2 * Math.PI)) * 60) + 60) % 60;
}

/** Moves to another hour and keeps the minutes. */
export function setHour(value: number, hour: number, limits: DialLimits): number {
  return keep(hour * 60 + (value % 60), limits);
}

/** A touch goes straight to the minute, within the same hour. */
export function tapDial(value: number, minute: number, limits: DialLimits): number {
  // With a single turn the top is both ends; the touch means the nearer one.
  if (limits.max === 60) return keep(minute === 0 && value > 30 ? 60 : minute, limits);
  return keep(Math.floor(value / 60) * 60 + minute, limits);
}

/** A drag moves the short way round from where the hand is. */
export function turnDial(value: number, minute: number, limits: DialLimits): number {
  return keep(value + ((minute - (value % 60) + 90) % 60) - 30, limits);
}
