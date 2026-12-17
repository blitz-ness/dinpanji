/**
 * Reads JSON files: Dinpanji's own export, with everything it keeps, and a
 * simple shape that many apps use, a list of habits that each carry a list of
 * the days they were done.
 */
import { dayKey, isDayKey, type DayKey } from '../dates';
import { EXPORT_FORMAT, EXPORT_VERSION } from '../export/format';
import { normaliseSession } from '../focus/focus';
import { normaliseDaily } from '../daily/daily';
import { normaliseAim, normaliseArea } from '../compass/compass';
import { normaliseDayLog } from '../daylog/daylog';
import { normaliseMoneyMonth } from '../money/money';
import { normaliseBook, normaliseHighlight, normaliseReadDay } from '../reading/reading';
import { normalisePause } from '../pause/pause';
import { normaliseNote } from '../notes/notes';
import { normaliseReset } from '../reset/reset';
import { normaliseContact, normalisePerson } from '../people/people';
import { normaliseAttentionDay, normaliseDistraction } from '../attention/attention';
import { cleanVo2, normaliseMove } from '../body/body';
import { normaliseReflection, normaliseUndone } from '../reflect/reflect';
import { normalisePlanItem } from '../plan/plan';
import { normaliseUrge } from '../habits/urges';
import { MAX_ONE_THING_LENGTH, MAX_REVIEW_NOTE_LENGTH, type WeekReview } from '../habits/review';
import { HABIT_KINDS, type HabitKind } from '../habits/types';
import { PlanBuilder } from './builder';
import { readNumber, settleHabit } from './tables';
import { readDay } from './days';
import type { ImportedFocus, ImportRead } from './types';

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');

function readDinpanji(data: Json): ImportRead {
  const version = typeof data.version === 'number' ? data.version : 0;
  if (version > EXPORT_VERSION) return { ok: false, problem: 'newer' };
  const builder = new PlanBuilder();
  const names = new Map<string, string>();

  for (const raw of Array.isArray(data.habits) ? data.habits : []) {
    if (!isObject(raw)) continue;
    const kind = (HABIT_KINDS as readonly unknown[]).includes(raw.kind) ? (raw.kind as HabitKind) : 'check';
    const { id, order: _order, ...details } = raw;
    const name = builder.habit(text(raw.name), {
      kind,
      target: typeof raw.target === 'number' ? raw.target : 1,
      unit: text(raw.unit),
      archived: raw.archived === true,
      details,
    });
    if (name && typeof id === 'string') names.set(id, name);
  }

  // Habits get new ids here, so the link to a replacement travels by name.
  for (const name of names.values()) {
    const details = builder.info(name)?.details;
    if (details?.insteadId) details.insteadId = names.get(text(details.insteadId));
  }

  for (const raw of Array.isArray(data.checkIns) ? data.checkIns : []) {
    const name = isObject(raw) ? names.get(text(raw.habitId)) : undefined;
    if (!name || !isObject(raw) || !isDayKey(raw.day)) {
      builder.skippedRows += 1;
      continue;
    }
    builder.amount(name, raw.day, typeof raw.amount === 'number' ? raw.amount : 0, raw.tiny === true);
  }

  for (const raw of Array.isArray(data.restDays) ? data.restDays : []) {
    const name = isObject(raw) ? names.get(text(raw.habitId)) : undefined;
    if (name && isObject(raw) && isDayKey(raw.day)) builder.rest(name, raw.day);
  }

  const plan = builder.build('dinpanji');
  const reviews: WeekReview[] = [];
  for (const raw of Array.isArray(data.reviews) ? data.reviews : []) {
    if (!isObject(raw) || !isDayKey(raw.weekStart) || !isDayKey(raw.day)) continue;
    reviews.push({
      weekStart: raw.weekStart,
      day: raw.day,
      oneThing: text(raw.oneThing).slice(0, MAX_ONE_THING_LENGTH),
      note: text(raw.note).slice(0, MAX_REVIEW_NOTE_LENGTH),
    });
  }
  plan.reviews = reviews;
  for (const raw of Array.isArray(data.focusSessions) ? data.focusSessions : []) {
    if (!isObject(raw)) continue;
    const session = normaliseSession(text(raw.id), raw);
    if (!session) continue;
    const habit = session.habitId ? (names.get(session.habitId) ?? '') : '';
    const focus: ImportedFocus = { habit, day: session.day, start: session.start, minutes: session.minutes, device: session.device };
    if (session.flow) focus.flow = session.flow;
    if (session.craft) focus.craft = session.craft;
    plan.focus.push(focus);
  }
  for (const raw of Array.isArray(data.urges) ? data.urges : []) {
    if (!isObject(raw)) continue;
    const urge = normaliseUrge(text(raw.id), raw);
    const habit = urge ? names.get(urge.habitId) : undefined;
    if (!urge || !habit) continue;
    plan.urges.push({ habit, day: urge.day, at: urge.at, device: urge.device, slipped: urge.slipped, trigger: urge.trigger });
  }
  for (const raw of Array.isArray(data.dailies) ? data.dailies : []) {
    const item = isObject(raw) ? normaliseDaily(raw.day, raw) : null;
    if (item) plan.dailies.push(item);
  }
  for (const raw of Array.isArray(data.dayLogs) ? data.dayLogs : []) {
    const log = isObject(raw) ? normaliseDayLog(raw.day, raw) : null;
    if (log) plan.dayLogs.push(log);
  }
  for (const raw of Array.isArray(data.lifeAreas) ? data.lifeAreas : []) {
    const area = isObject(raw) ? normaliseArea(raw.id, raw) : null;
    if (area) plan.lifeAreas.push(area);
  }
  for (const raw of Array.isArray(data.aims) ? data.aims : []) {
    const aim = isObject(raw) ? normaliseAim(raw.period, raw) : null;
    if (aim) plan.aims.push(aim);
  }
  for (const raw of Array.isArray(data.planItems) ? data.planItems : []) {
    const item = isObject(raw) ? normalisePlanItem(raw.id, raw) : null;
    if (item) plan.planItems.push(item);
  }
  for (const raw of Array.isArray(data.moves) ? data.moves : []) {
    const move = isObject(raw) ? normaliseMove(raw.id, raw) : null;
    if (move) plan.moves.push(move);
  }
  for (const raw of Array.isArray(data.bodyRests) ? data.bodyRests : []) if (isDayKey(raw)) plan.bodyRests.push(raw);
  for (const raw of Array.isArray(data.attention) ? data.attention : []) {
    const day = isObject(raw) ? normaliseAttentionDay(raw.day, raw) : null;
    if (day) plan.attention.push(day);
  }
  for (const raw of Array.isArray(data.distractions) ? data.distractions : []) {
    const d = isObject(raw) ? normaliseDistraction(raw.id, raw) : null;
    if (d) plan.distractions.push(d);
  }
  for (const raw of Array.isArray(data.reflections) ? data.reflections : []) {
    const r = isObject(raw) ? normaliseReflection(raw.day, raw) : null;
    if (r) plan.reflections.push(r);
  }
  for (const raw of Array.isArray(data.undone) ? data.undone : []) {
    const u = isObject(raw) ? normaliseUndone(raw.id, raw) : null;
    if (u) plan.undone.push(u);
  }
  for (const raw of Array.isArray(data.moneyMonths) ? data.moneyMonths : []) {
    const m = isObject(raw) ? normaliseMoneyMonth(raw.month, raw) : null;
    if (m) plan.moneyMonths.push(m);
  }
  for (const raw of Array.isArray(data.books) ? data.books : []) {
    const b = isObject(raw) ? normaliseBook(raw.id, raw) : null;
    if (b) plan.books.push(b);
  }
  for (const raw of Array.isArray(data.highlights) ? data.highlights : []) {
    const h = isObject(raw) ? normaliseHighlight(raw.id, raw) : null;
    if (h) plan.highlights.push(h);
  }
  for (const raw of Array.isArray(data.readDays) ? data.readDays : []) {
    const d = isObject(raw) ? normaliseReadDay(raw) : null;
    if (d) plan.readDays.push(d);
  }
  for (const raw of Array.isArray(data.pauses) ? data.pauses : []) {
    const p = isObject(raw) ? normalisePause(raw.id, raw) : null;
    if (p) plan.pauses.push(p);
  }
  for (const raw of Array.isArray(data.people) ? data.people : []) {
    const p = isObject(raw) ? normalisePerson(raw.id, raw) : null;
    if (p) plan.people.push(p);
  }
  for (const raw of Array.isArray(data.contacts) ? data.contacts : []) {
    const c = isObject(raw) ? normaliseContact(raw.id, raw) : null;
    if (c) plan.contacts.push(c);
  }
  for (const raw of Array.isArray(data.notes) ? data.notes : []) {
    const n = isObject(raw) ? normaliseNote(raw.id, raw) : null;
    if (n) plan.notes.push(n);
  }
  for (const raw of Array.isArray(data.resets) ? data.resets : []) {
    const r = isObject(raw) ? normaliseReset(raw.id, raw) : null;
    if (r) plan.resets.push(r);
  }
  if (typeof data.birthYear === 'number' && Number.isInteger(data.birthYear) && data.birthYear >= 1900) plan.birthYear = data.birthYear;
  plan.vo2Goal = cleanVo2(data.vo2Goal);
  for (const raw of Array.isArray(data.habitAreas) ? data.habitAreas : []) {
    const habit = isObject(raw) ? names.get(text(raw.habitId)) : undefined;
    if (habit && isObject(raw) && typeof raw.areaId === 'string' && raw.areaId) plan.habitAreas.push({ habit, areaId: raw.areaId });
  }
  return plan.habits.length > 0 ? { ok: true, plan } : { ok: false, problem: 'unknown' };
}

/** A date as text, or as milliseconds or seconds since 1970, read in the device's time zone. */
function readDayValue(value: unknown): DayKey | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return dayKey(new Date(value > 1e11 ? value : value * 1000));
  }
  return readDay(text(value));
}

const HISTORY_KEYS = ['records', 'entries', 'checkins', 'checkIns', 'history', 'completions', 'logs', 'days', 'dates'];
const DAY_KEYS = ['day', 'date', 'completedAt', 'timestamp', 'time'];
const AMOUNT_KEYS = ['amount', 'value', 'count', 'quantity', 'progress'];

/** A list of habits, each with the days it was done: [{ name, records: [{ day, done }] }] and similar. */
function readHabitList(list: unknown[]): ImportRead {
  const builder = new PlanBuilder();
  for (const raw of list) {
    if (!isObject(raw)) continue;
    const name = builder.habit(text(raw.name ?? raw.title ?? raw.habit), {
      unit: text(raw.unit) || undefined,
      target: typeof raw.target === 'number' ? raw.target : typeof raw.goal === 'number' ? raw.goal : undefined,
      archived: raw.archived === true,
    });
    if (!name) continue;
    const key = HISTORY_KEYS.find((k) => Array.isArray(raw[k]));
    const history = key ? (raw[key] as unknown[]) : [];
    const doneAmounts: number[] = [];
    for (const item of history) {
      if (typeof item === 'string') {
        const day = readDay(item);
        if (day) builder.amount(name, day, 1);
        else builder.skippedRows += 1;
        continue;
      }
      if (!isObject(item)) continue;
      const dayKey = DAY_KEYS.find((k) => item[k] !== undefined);
      const day = dayKey ? readDayValue(item[dayKey]) : null;
      if (!day) {
        builder.skippedRows += 1;
        continue;
      }
      if (item.skipped === true || item.rest === true) builder.rest(name, day);
      if (item.done === false || item.completed === false) continue;
      const amountKey = AMOUNT_KEYS.find((k) => item[k] !== undefined);
      const amount = amountKey ? readNumber(text(item[amountKey])) : NaN;
      const value = amount > 0 ? amount : item.done === true || item.completed === true || !amountKey ? 1 : 0;
      if (value > 0 && (item.done === true || item.completed === true)) doneAmounts.push(value);
      builder.amount(name, day, value);
    }
    settleHabit(builder, name, doneAmounts);
  }
  const plan = builder.build('json');
  return plan.habits.length > 0 ? { ok: true, plan } : { ok: false, problem: 'unknown' };
}

export function readJson(input: string): ImportRead {
  let data: unknown;
  try {
    data = JSON.parse(input.charCodeAt(0) === 0xfeff ? input.slice(1) : input);
  } catch {
    return { ok: false, problem: 'unknown' };
  }
  if (isObject(data) && data.format === EXPORT_FORMAT) return readDinpanji(data);
  if (Array.isArray(data)) return readHabitList(data);
  if (isObject(data) && Array.isArray(data.habits)) return readHabitList(data.habits);
  return { ok: false, problem: 'unknown' };
}
