/**
 * The focus timer and the deep-hours scoreboard (Deep Work: count the hours
 * of undistracted work, and keep a score you can see). A run is the timer
 * that is going on this device right now; a session is a finished run that
 * syncs like any other data. A session on a minutes habit also adds its
 * minutes to that habit for the day.
 */
import { addDays, dayKey, isDayKey, startOfWeek, type DayKey } from '../dates';
import { DAY_PARTS, dayPartOf, type DayPart } from '../habits/stats';

export const FOCUS_PRESETS = [15, 25, 50, 90] as const;
export const MIN_FOCUS_MINUTES = 1;
/** Just five minutes, to get going; less than this left of a habit isn't worth a timer of its own. */
export const SHORT_FOCUS_MINUTES = 5;
export const MAX_FOCUS_MINUTES = 180;
export const DEFAULT_FOCUS_MINUTES = 25;
export const SCOREBOARD_WEEKS = 8;

/** A focus timer that is running or paused on this device. */
export interface FocusRun {
  /** The minutes habit the time goes to, or '' for focus time on its own. */
  habitId: string;
  plannedMinutes: number;
  startedAt: number;
  /** When it was paused, or null while it runs. */
  pausedAt: number | null;
  /** Time spent paused before the current pause, in milliseconds. */
  pausedMs: number;
}

/** A finished focus session. */
export interface FocusSession {
  /** `${device}|${start}`, so the same session from two syncs is one row. */
  id: string;
  habitId: string;
  day: DayKey;
  start: number;
  minutes: number;
  device: string;
  /** How absorbed you were, 1 to 5 (Flow: challenge meets skill), or 0 / missing when not rated. */
  flow?: number;
  /** How good the work itself was, 1 to CRAFT_MAX (Slow Productivity: obsess over quality); missing when not rated. */
  craft?: number;
}

export const FLOW_MAX = 5;
/** Rough, good, and proud of it. */
export const CRAFT_MAX = 3;

/** A flow rating, or 0 for anything that isn't a whole number from 1 to 5. */
export function cleanFlow(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= FLOW_MAX ? value : 0;
}

export function cleanCraft(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= CRAFT_MAX ? value : 0;
}

export function clampMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_FOCUS_MINUTES;
  return Math.min(MAX_FOCUS_MINUTES, Math.max(MIN_FOCUS_MINUTES, Math.round(minutes)));
}

/** A good first length for a habit: what is left of today's target, or 25 minutes. */
export function suggestedMinutes(target: number, doneToday: number): number {
  const left = target - doneToday;
  return left >= SHORT_FOCUS_MINUTES ? clampMinutes(left) : DEFAULT_FOCUS_MINUTES;
}

export function startRun(habitId: string, plannedMinutes: number, now: number): FocusRun {
  return { habitId, plannedMinutes: clampMinutes(plannedMinutes), startedAt: now, pausedAt: null, pausedMs: 0 };
}

export function pauseRun(run: FocusRun, now: number): FocusRun {
  return run.pausedAt === null ? { ...run, pausedAt: now } : run;
}

export function resumeRun(run: FocusRun, now: number): FocusRun {
  if (run.pausedAt === null) return run;
  return { ...run, pausedAt: null, pausedMs: run.pausedMs + Math.max(0, now - run.pausedAt) };
}

/** Focused time so far, never more than the planned length. */
export function elapsedMs(run: FocusRun, now: number): number {
  const until = run.pausedAt ?? now;
  const ms = until - run.startedAt - run.pausedMs;
  return Math.min(run.plannedMinutes * 60_000, Math.max(0, ms));
}

export function remainingMs(run: FocusRun, now: number): number {
  return run.plannedMinutes * 60_000 - elapsedMs(run, now);
}

export function isFinished(run: FocusRun, now: number): boolean {
  return remainingMs(run, now) <= 0;
}

/** When a running timer will reach zero, or null while paused. */
export function endsAt(run: FocusRun, now: number): number | null {
  return run.pausedAt === null ? now + remainingMs(run, now) : null;
}

/** Whole minutes to keep when a run ends now. */
export function focusedMinutes(run: FocusRun, now: number): number {
  return Math.floor(elapsedMs(run, now) / 60_000);
}

/** The session a run becomes, or null when less than a minute was focused. */
export function sessionFrom(run: FocusRun, device: string, now: number): FocusSession | null {
  const minutes = focusedMinutes(run, now);
  if (minutes < 1) return null;
  return {
    id: `${device}|${run.startedAt}`,
    habitId: run.habitId,
    day: dayKey(new Date(run.startedAt)),
    start: run.startedAt,
    minutes,
    device,
  };
}

/** Reads a saved run; anything malformed counts as no run. */
export function normaliseRun(value: unknown): FocusRun | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const startedAt = num(v.startedAt);
  const planned = num(v.plannedMinutes);
  if (startedAt === null || planned === null) return null;
  const pausedAt = num(v.pausedAt);
  return {
    habitId: typeof v.habitId === 'string' ? v.habitId : '',
    plannedMinutes: clampMinutes(planned),
    startedAt,
    pausedAt,
    pausedMs: Math.max(0, num(v.pausedMs) ?? 0),
  };
}

/** Reads a session from synced data; returns null for anything that can't be trusted. */
export function normaliseSession(id: string, value: Record<string, unknown>): FocusSession | null {
  const { habitId, day, start, minutes, device } = value;
  if (!isDayKey(day) || typeof start !== 'number' || !Number.isFinite(start) || typeof device !== 'string') return null;
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) return null;
  const session: FocusSession = {
    id,
    habitId: typeof habitId === 'string' ? habitId : '',
    day,
    start,
    minutes: Math.min(MAX_FOCUS_MINUTES, Math.round(minutes)),
    device,
  };
  const flow = cleanFlow(value.flow);
  if (flow > 0) session.flow = flow;
  const craft = cleanCraft(value.craft);
  if (craft > 0) session.craft = craft;
  return session;
}

export interface Scoreboard {
  todayMinutes: number;
  weekMinutes: number;
  /** Oldest first, ending with this week. */
  weeks: { weekStart: DayKey; minutes: number }[];
  bestWeekMinutes: number;
  sessionsToday: number;
}

/** Deep minutes today, this week and in each of the last weeks. */
export function scoreboard(sessions: FocusSession[], today: DayKey, weekStart: number, weeks = SCOREBOARD_WEEKS): Scoreboard {
  const thisWeek = startOfWeek(today, weekStart);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, -7 * (weeks - 1 - i)));
  const totals = new Map(starts.map((s) => [s, 0]));
  let todayMinutes = 0;
  let sessionsToday = 0;
  let best = 0;
  const allWeeks = new Map<DayKey, number>();
  for (const s of sessions) {
    if (s.day > today) continue;
    const week = startOfWeek(s.day, weekStart);
    allWeeks.set(week, (allWeeks.get(week) ?? 0) + s.minutes);
    if (totals.has(week)) totals.set(week, (totals.get(week) ?? 0) + s.minutes);
    if (s.day === today) {
      todayMinutes += s.minutes;
      sessionsToday += 1;
    }
  }
  for (const m of allWeeks.values()) best = Math.max(best, m);
  return {
    todayMinutes,
    weekMinutes: totals.get(thisWeek) ?? 0,
    weeks: starts.map((weekStart) => ({ weekStart, minutes: totals.get(weekStart) ?? 0 })),
    bestWeekMinutes: best,
    sessionsToday,
  };
}

/** Minutes as whole hours and the minutes left over, for "1 h 25 min". */
export function hoursAndMinutes(minutes: number): { hours: number; minutes: number } {
  const total = Math.max(0, Math.round(minutes));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

export interface FlowStats {
  /** Sessions with a rating in the window. */
  rated: number;
  /** The average rating, or 0 with none. */
  average: number;
  /** The part of the day with the best average, from at least three rated sessions there; null until then. */
  bestPart: DayPart | null;
}

/**
 * How absorbed your focus sessions felt over the last `days` days, and when in
 * the day they go best (Flow, Deep Work: protect the hours that work for you).
 */
export function flowStats(sessions: FocusSession[], today: DayKey, days = 30): FlowStats {
  const from = addDays(today, -(days - 1));
  const parts = new Map<DayPart, { sum: number; n: number }>();
  let sum = 0;
  let rated = 0;
  for (const s of sessions) {
    if (!s.flow || s.day < from || s.day > today) continue;
    sum += s.flow;
    rated += 1;
    const part = dayPartOf(new Date(s.start).getHours());
    const p = parts.get(part) ?? { sum: 0, n: 0 };
    p.sum += s.flow;
    p.n += 1;
    parts.set(part, p);
  }
  let bestPart: DayPart | null = null;
  let bestAvg = 0;
  for (const part of DAY_PARTS) {
    const p = parts.get(part);
    if (!p || p.n < 3) continue;
    if (p.sum / p.n > bestAvg) {
      bestAvg = p.sum / p.n;
      bestPart = part;
    }
  }
  return { rated, average: rated > 0 ? sum / rated : 0, bestPart };
}

export interface CraftStats {
  /** Sessions with a rating in the window, and how many of them you were proud of. */
  rated: number;
  proud: number;
  /** The same for the window before it. */
  ratedBefore: number;
  proudBefore: number;
}

/** How often the work was something to be proud of over the last `days` days, next to the `days` before. */
export function craftStats(sessions: FocusSession[], today: DayKey, days = 30): CraftStats {
  const from = addDays(today, -(days - 1));
  const before = addDays(from, -days);
  const out: CraftStats = { rated: 0, proud: 0, ratedBefore: 0, proudBefore: 0 };
  for (const s of sessions) {
    if (!s.craft || s.day < before || s.day > today) continue;
    const proud = s.craft === CRAFT_MAX ? 1 : 0;
    if (s.day >= from) {
      out.rated += 1;
      out.proud += proud;
    } else {
      out.ratedBefore += 1;
      out.proudBefore += proud;
    }
  }
  return out;
}
