/**
 * What the app notices about the person over time, worked out on the device
 * from what they log. Each finding is an insight with the evidence behind it,
 * so the profile can show why something changed and the person can say it
 * isn't right. Insights refine the answers given on first open; they never
 * replace an insight the person turned away.
 */
import { addDays, dayRange, weekday, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import type { Move } from '../body/body';
import { flowStats, type FocusSession } from '../focus/focus';
import { isDoneOn, logFor, type HabitLog } from '../habits/log';
import { isPlannedOn } from '../habits/schedule';
import { dayPartOf, type DayPart } from '../habits/stats';
import type { CheckIn, Habit } from '../habits/types';
import type { BestTime, Persona } from './persona';
import { SLEEP_NEED_MAX, SLEEP_NEED_MIN, SLEEP_NEED_STEP } from './sleepNeed';
import { bodyState, HRV_LOW_RATIO, LATE_MINUTES, type DaySignals } from '../signals/signals';

// Local copies, so this lazily loaded module doesn't pull setup.ts into the shared chunk.
function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function fromMinutes(minutes: number): string {
  const day = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(day / 60)).padStart(2, '0')}:${String(day % 60).padStart(2, '0')}`;
}

export const LEARN_DAYS = 28;
/** Days with a check-in needed before the start of the day is worth trusting. */
export const MIN_START_DAYS = 7;
export const MIN_FOCUS_SESSIONS = 5;
export const MIN_FOCUS_MINUTES = 150;
/** A weekday counts as harder when it is this much below the habit's other days. */
export const SLIP_GAP = 0.35;
export const MIN_SLIP_OTHERS = 0.5;
export const MAX_SLIP_INSIGHTS = 2;
export const MIN_TINY_DONE = 10;
export const TINY_SHARE = 0.4;
export const MIN_ENERGY_LOGS = 14;
export const ENERGY_GAP = 1;
export const MIN_SLEEP_LOGS = 7;
/** Good days needed before the sleep that comes before them is trusted as the person's need. */
export const MIN_GOOD_DAYS = 5;

export type Insight =
  | { id: 'start'; kind: 'start'; time: string; days: number }
  | { id: 'end'; kind: 'end'; time: string; days: number }
  | { id: 'focus'; kind: 'focus'; part: DayPart; minutes: number; sessions: number }
  | { id: 'flow'; kind: 'flow'; part: DayPart; rated: number }
  | { id: string; kind: 'slip'; habitId: string; weekday: number; rate: number; others: number }
  | { id: 'tiny'; kind: 'tiny'; share: number; done: number }
  | { id: 'energy'; kind: 'energy'; best: number; worst: number; logs: number }
  | { id: 'sleep'; kind: 'sleep'; minutes: number; logs: number }
  | { id: 'need'; kind: 'need'; minutes: number; days: number }
  | { id: 'rebound'; kind: 'rebound'; minutes: number; times: number }
  | { id: 'shortLow'; kind: 'shortLow'; low: number; others: number }
  | { id: 'active'; kind: 'active'; minutes: number; usual: number }
  | { id: 'lateLow'; kind: 'lateLow'; low: number; others: number }
  | { id: 'hrvLow'; kind: 'hrvLow'; low: number; others: number };

export interface LearnInput {
  habits: readonly Habit[];
  checkIns: readonly CheckIn[];
  logs: Map<string, HabitLog>;
  sessions: readonly FocusSession[];
  dayLogs: readonly DayLog[];
  /** Movement logged in body and rest, for weeks much busier than usual. */
  moves?: readonly Move[];
  /** The person's sleep need, to tell short nights from long ones. */
  sleepNeed?: number;
  /** Watch and phone signals, when read. */
  signals?: readonly DaySignals[];
  today: DayKey;
}

function minuteOf(at: number): number {
  const d = new Date(at);
  return d.getHours() * 60 + d.getMinutes();
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2);
}

/** When the person's logging day usually starts and ends: the first and last check-in of each day. */
function startAndEnd(checkIns: readonly CheckIn[], from: DayKey, today: DayKey): Insight[] {
  const first = new Map<DayKey, number>();
  const last = new Map<DayKey, number>();
  for (const c of checkIns) {
    if (c.amount <= 0 || c.at <= 0 || c.day < from || c.day > today) continue;
    // Only check-ins made on the day itself; one filled in later says nothing about the day's shape.
    const d = new Date(c.at);
    const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (local !== c.day) continue;
    const m = minuteOf(c.at);
    if (!first.has(c.day) || m < first.get(c.day)!) first.set(c.day, m);
    if (!last.has(c.day) || m > last.get(c.day)!) last.set(c.day, m);
  }
  const out: Insight[] = [];
  if (first.size >= MIN_START_DAYS) {
    const start = median([...first.values()]);
    if (start < 12 * 60) out.push({ id: 'start', kind: 'start', time: fromMinutes(Math.round(start / 5) * 5), days: first.size });
    const end = median([...last.values()]);
    if (end >= 18 * 60) out.push({ id: 'end', kind: 'end', time: fromMinutes(Math.round(end / 5) * 5), days: last.size });
  }
  return out;
}

function focusInsights(sessions: readonly FocusSession[], from: DayKey, today: DayKey): Insight[] {
  const recent = sessions.filter((s) => s.day >= from && s.day <= today && s.minutes > 0);
  const out: Insight[] = [];
  const minutes = new Map<DayPart, number>();
  for (const s of recent) {
    const part = dayPartOf(new Date(s.start).getHours());
    minutes.set(part, (minutes.get(part) ?? 0) + s.minutes);
  }
  const total = [...minutes.values()].reduce((a, b) => a + b, 0);
  if (recent.length >= MIN_FOCUS_SESSIONS && total >= MIN_FOCUS_MINUTES) {
    const [part, m] = [...minutes.entries()].sort((a, b) => b[1] - a[1])[0]!;
    out.push({ id: 'focus', kind: 'focus', part, minutes: m, sessions: recent.length });
  }
  const flow = flowStats([...sessions], today, LEARN_DAYS);
  if (flow.bestPart) out.push({ id: 'flow', kind: 'flow', part: flow.bestPart, rated: flow.rated });
  return out;
}

/** Weekdays on which a habit is done much less often than on its other days. */
function slipInsights(habits: readonly Habit[], logs: Map<string, HabitLog>, from: DayKey, today: DayKey): Insight[] {
  const out: (Insight & { kind: 'slip' })[] = [];
  const yesterday = addDays(today, -1);
  for (const habit of habits) {
    if (habit.archived || habit.kind === 'avoid') continue;
    if (habit.schedule.type !== 'daily' && habit.schedule.type !== 'weekdays') continue;
    const start = habit.startDay > from ? habit.startDay : from;
    if (start > yesterday) continue;
    const log = logFor(logs, habit.id);
    const planned = new Array<number>(7).fill(0);
    const done = new Array<number>(7).fill(0);
    for (const day of dayRange(start, yesterday)) {
      if (!isPlannedOn(habit.schedule, day) || log.rests.has(day)) continue;
      const w = weekday(day);
      planned[w]! += 1;
      if (isDoneOn(habit, log, day)) done[w]! += 1;
    }
    let worst = -1;
    let worstRate = 2;
    for (let w = 0; w < 7; w++) {
      if (planned[w]! < 3) continue;
      const rate = done[w]! / planned[w]!;
      if (rate < worstRate) {
        worstRate = rate;
        worst = w;
      }
    }
    if (worst < 0) continue;
    const otherPlanned = planned.reduce((a, b, i) => (i === worst ? a : a + b), 0);
    const otherDone = done.reduce((a, b, i) => (i === worst ? a : a + b), 0);
    if (otherPlanned < 6) continue;
    const others = otherDone / otherPlanned;
    if (others >= MIN_SLIP_OTHERS && others - worstRate >= SLIP_GAP) {
      out.push({ id: `slip:${habit.id}`, kind: 'slip', habitId: habit.id, weekday: worst, rate: worstRate, others });
    }
  }
  return out.sort((a, b) => b.others - b.rate - (a.others - a.rate)).slice(0, MAX_SLIP_INSIGHTS);
}

function tinyInsight(habits: readonly Habit[], logs: Map<string, HabitLog>, from: DayKey, today: DayKey): Insight[] {
  let doneDays = 0;
  let tinyDays = 0;
  for (const habit of habits) {
    if (habit.archived || !habit.tiny) continue;
    for (const [day, total] of logFor(logs, habit.id).totals) {
      if (day < from || day > today || total.amount <= 0) continue;
      doneDays += 1;
      if (total.tiny) tinyDays += 1;
    }
  }
  if (doneDays < MIN_TINY_DONE) return [];
  const share = tinyDays / doneDays;
  return share >= TINY_SHARE ? [{ id: 'tiny', kind: 'tiny', share, done: doneDays }] : [];
}

function energyInsight(dayLogs: readonly DayLog[], today: DayKey): Insight[] {
  const from = addDays(today, -LEARN_DAYS * 2);
  const sums = new Array<number>(7).fill(0);
  const counts = new Array<number>(7).fill(0);
  let logs = 0;
  for (const l of dayLogs) {
    if (l.energy <= 0 || l.day < from || l.day > today) continue;
    const w = weekday(l.day);
    sums[w]! += l.energy;
    counts[w]! += 1;
    logs += 1;
  }
  if (logs < MIN_ENERGY_LOGS) return [];
  const avg = sums.map((s, w) => (counts[w]! >= 2 ? s / counts[w]! : NaN));
  let best = -1;
  let worst = -1;
  avg.forEach((a, w) => {
    if (Number.isNaN(a)) return;
    if (best < 0 || a > avg[best]!) best = w;
    if (worst < 0 || a < avg[worst]!) worst = w;
  });
  if (best < 0 || worst < 0 || avg[best]! - avg[worst]! < ENERGY_GAP) return [];
  return [{ id: 'energy', kind: 'energy', best, worst, logs }];
}

function sleepInsight(dayLogs: readonly DayLog[], today: DayKey): Insight[] {
  const from = addDays(today, -14);
  const nights = dayLogs.filter((l) => l.sleep > 0 && l.day >= from && l.day <= today).map((l) => l.sleep);
  if (nights.length < MIN_SLEEP_LOGS) return [];
  const minutes = Math.round(nights.reduce((a, b) => a + b, 0) / nights.length / 15) * 15;
  return [{ id: 'sleep', kind: 'sleep', minutes, logs: nights.length }];
}

/**
 * How much sleep the person seems to need: the usual sleep before days with
 * good energy (4 or 5) over the last eight weeks.
 */
function needInsight(dayLogs: readonly DayLog[], today: DayKey): Insight[] {
  const from = addDays(today, -LEARN_DAYS * 2);
  const good = dayLogs.filter((l) => l.day >= from && l.day <= today && l.sleep > 0 && l.energy >= 4).map((l) => l.sleep);
  if (good.length < MIN_GOOD_DAYS) return [];
  const minutes = Math.min(SLEEP_NEED_MAX, Math.max(SLEEP_NEED_MIN, Math.round(median(good) / SLEEP_NEED_STEP) * SLEEP_NEED_STEP));
  return [{ id: 'need', kind: 'need', minutes, days: good.length }];
}

/** A short night is this much under the need. */
export const SHORT_NIGHT = 60;
export const MIN_REBOUNDS = 3;

/**
 * Rebound nights (as the Rise app uses): after two or more short nights,
 * the first long one shows what the body takes when it can. Catching up
 * overshoots the everyday need a little, so the need is read as half an
 * hour less.
 */
function reboundInsight(dayLogs: readonly DayLog[], today: DayKey, need: number): Insight[] {
  const from = addDays(today, -LEARN_DAYS * 3);
  const nights = dayLogs.filter((l) => l.sleep > 0 && l.day >= from && l.day <= today).sort((a, b) => (a.day < b.day ? -1 : 1));
  const rebounds: number[] = [];
  let shortRun = 0;
  let prevDay: DayKey | '' = '';
  for (const night of nights) {
    if (prevDay && addDays(prevDay, 1) !== night.day) shortRun = 0;
    if (night.sleep <= need - SHORT_NIGHT) shortRun += 1;
    else {
      if (shortRun >= 2 && night.sleep >= need - 15) rebounds.push(night.sleep);
      shortRun = 0;
    }
    prevDay = night.day;
  }
  if (rebounds.length < MIN_REBOUNDS) return [];
  return [{ id: 'rebound', kind: 'rebound', minutes: Math.round(median(rebounds) / 15) * 15, times: rebounds.length }];
}

/** Whether energy is lower on days after a short night. */
function shortLowInsight(dayLogs: readonly DayLog[], today: DayKey, need: number): Insight[] {
  const from = addDays(today, -LEARN_DAYS * 2);
  const short: number[] = [];
  const others: number[] = [];
  for (const l of dayLogs) {
    if (l.day < from || l.day > today || l.sleep <= 0 || l.energy <= 0) continue;
    (l.sleep <= need - SHORT_NIGHT ? short : others).push(l.energy);
  }
  if (short.length < 4 || others.length < 4) return [];
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const low = avg(short);
  const rest = avg(others);
  return rest - low >= 0.75 ? [{ id: 'shortLow', kind: 'shortLow', low, others: rest }] : [];
}

function average(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Whether energy is lower after a late night on the phone, or on days the watch shows a low HRV. */
function signalInsights(dayLogs: readonly DayLog[], signals: readonly DaySignals[], today: DayKey): Insight[] {
  const from = addDays(today, -LEARN_DAYS * 2);
  const energy = new Map(dayLogs.filter((l) => l.day >= from && l.day <= today && l.energy > 0).map((l) => [l.day, l.energy]));
  const out: Insight[] = [];
  const late: number[] = [];
  const calm: number[] = [];
  const lowHrv: number[] = [];
  const usualHrv: number[] = [];
  for (const s of signals) {
    const e = energy.get(s.day);
    if (e === undefined) continue;
    if (s.late >= 0) (s.late >= LATE_MINUTES ? late : calm).push(e);
    const ratio = bodyState(signals, s.day).hrvRatio;
    if (ratio !== null) (ratio < HRV_LOW_RATIO ? lowHrv : usualHrv).push(e);
  }
  if (late.length >= 4 && calm.length >= 4 && average(calm) - average(late) >= 0.75) {
    out.push({ id: 'lateLow', kind: 'lateLow', low: average(late), others: average(calm) });
  }
  if (lowHrv.length >= 4 && usualHrv.length >= 4 && average(usualHrv) - average(lowHrv) >= 0.75) {
    out.push({ id: 'hrvLow', kind: 'hrvLow', low: average(lowHrv), others: average(usualHrv) });
  }
  return out;
}

/** A week with much more movement than the four before suggests a little more sleep. */
function activeInsight(moves: readonly Move[], today: DayKey): Insight[] {
  const weekFrom = addDays(today, -6);
  const before = addDays(today, -34);
  let week = 0;
  let earlier = 0;
  for (const m of moves) {
    if (m.day >= weekFrom && m.day <= today) week += m.minutes;
    else if (m.day >= before && m.day < weekFrom) earlier += m.minutes;
  }
  const usual = earlier / 4;
  return usual >= 60 && week >= usual * 1.5 ? [{ id: 'active', kind: 'active', minutes: week, usual: Math.round(usual) }] : [];
}

/** Everything the app can tell from the last four weeks, steadiest first. */
export function learn(input: LearnInput): Insight[] {
  const from = addDays(input.today, -LEARN_DAYS);
  return [
    ...startAndEnd(input.checkIns, from, input.today),
    ...focusInsights(input.sessions, from, input.today),
    ...slipInsights(input.habits, input.logs, from, input.today),
    ...tinyInsight(input.habits, input.logs, from, input.today),
    ...energyInsight(input.dayLogs, input.today),
    ...sleepInsight(input.dayLogs, input.today),
    ...needInsight(input.dayLogs, input.today),
    ...reboundInsight(input.dayLogs, input.today, input.sleepNeed ?? 480),
    ...shortLowInsight(input.dayLogs, input.today, input.sleepNeed ?? 480),
    ...activeInsight(input.moves ?? [], input.today),
    ...signalInsights(input.dayLogs, input.signals ?? [], input.today),
  ];
}

function bestOf(part: DayPart): BestTime {
  return part === 'night' ? 'evening' : part;
}

/**
 * The answers refined by what the app has seen, leaving out anything the
 * person said isn't right: the day starts when check-ins start, the best
 * hours are where focus flows (or runs longest), and someone who leans on
 * tiny versions gets the gentle pace.
 */
export function refine(persona: Persona, insights: readonly Insight[]): Persona {
  const out = { ...persona };
  const live = insights.filter((i) => !persona.ignored.includes(i.id));
  const start = live.find((i) => i.kind === 'start');
  // The first check-in comes a little after waking.
  if (start && start.kind === 'start') out.wake = fromMinutes(Math.round((toMinutes(start.time) - 15) / 5) * 5);
  const flow = live.find((i) => i.kind === 'flow');
  const focus = live.find((i) => i.kind === 'focus');
  if (flow && flow.kind === 'flow') out.best = bestOf(flow.part);
  else if (focus && focus.kind === 'focus') out.best = bestOf(focus.part);
  if (live.some((i) => i.kind === 'tiny')) out.pace = 'gentle';
  // The nights after which you feel best and the rebound nights both point at the need; use both when there are both.
  const need = live.find((i) => i.kind === 'need');
  const rebound = live.find((i) => i.kind === 'rebound');
  const hints = [
    ...(need && need.kind === 'need' ? [need.minutes] : []),
    ...(rebound && rebound.kind === 'rebound' ? [rebound.minutes - 30] : []),
  ];
  if (hints.length > 0) {
    const mean = hints.reduce((a, b) => a + b, 0) / hints.length;
    out.sleepNeed = Math.min(SLEEP_NEED_MAX, Math.max(SLEEP_NEED_MIN, Math.round(mean / SLEEP_NEED_STEP) * SLEEP_NEED_STEP));
  }
  return out;
}
