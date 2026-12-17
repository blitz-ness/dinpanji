/**
 * How habits and check-ins are stored as TinyBase rows. Cells hold only
 * strings, numbers and booleans, so lists are kept as JSON text. Reading a
 * row always goes through the core normalisers, so a bad cell from another
 * device or an older version is repaired, never trusted.
 */
import type { Row, Table } from 'tinybase';

import type { DayKey } from '@/core/dates';
import { isDayKey } from '@/core/dates';
import { MAX_AREAS, normaliseAim, normaliseArea, sortAreas, type Aim, type LifeArea } from '@/core/compass/compass';
import { normaliseDaily, type DailyOne } from '@/core/daily/daily';
import { normaliseDayLog, type DayLog } from '@/core/daylog/daylog';
import { normaliseAttentionDay, normaliseDistraction, type AttentionDay, type Distraction } from '@/core/attention/attention';
import { normaliseMove, type Move } from '@/core/body/body';
import { normaliseReflection, normaliseUndone, type Reflection, type UndoneItem } from '@/core/reflect/reflect';
import { normaliseMoneyMonth, type MoneyMonth } from '@/core/money/money';
import { normalisePause, type Pause } from '@/core/pause/pause';
import { normaliseNote, type Note } from '@/core/notes/notes';
import { normaliseReset, type Reset } from '@/core/reset/reset';
import { normaliseContact, normalisePerson, type Contact, type Person } from '@/core/people/people';
import { normaliseBook, normaliseHighlight, normaliseReadDay, type Book, type Highlight, type ReadDay } from '@/core/reading/reading';
import { normalisePlanItem, type PlanItem } from '@/core/plan/plan';
import { normaliseSession, type FocusSession } from '@/core/focus/focus';
import { normaliseHabit } from '@/core/habits/habit';
import { MAX_ONE_THING_LENGTH, MAX_REVIEW_NOTE_LENGTH, type WeekReview } from '@/core/habits/review';
import type { CheckIn, Habit, RestDay } from '@/core/habits/types';
import { normaliseUrge, type Urge } from '@/core/habits/urges';

export const TABLES = {
  habits: 'habits',
  checkIns: 'checkIns',
  rests: 'rests',
  reviews: 'reviews',
  focus: 'focus',
  urges: 'urges',
  daily: 'daily',
  daylog: 'daylog',
  /** Watch and phone signals per day; see core/signals. */
  signals: 'signals',
  /** Time at a computer per computer and day, written by the desktop companion; see core/computer. */
  computerUse: 'computerUse',
  areas: 'areas',
  aims: 'aims',
  habitAreas: 'habitAreas',
  plan: 'plan',
  moves: 'moves',
  restDays: 'restDays',
  attention: 'attention',
  distractions: 'distractions',
  reflections: 'reflections',
  undone: 'undone',
  moneyMonths: 'moneyMonths',
  books: 'books',
  highlights: 'highlights',
  readDays: 'readDays',
  pauses: 'pauses',
  people: 'people',
  contacts: 'contacts',
  notes: 'notes',
  resets: 'resets',
  /** Minutes in work apps per device and day; see core/balance/work. */
  workUse: 'workUse',
  /** Meeting minutes per device and day, read from the phone's calendar. */
  meetings: 'meetings',
  /** Apps the person marked as work, personal or both, keyed by package or app name. */
  workApps: 'workApps',
  /** The weekly burnout check, one row per day it was taken; see core/balance/cbi. */
  burnoutChecks: 'burnoutChecks',
  /** The optional daily "how drained?" tap, one row per day. */
  drained: 'drained',
  /** Health Connect readings per day (heart, weight, water and more); see core/health/vitals. */
  vitals: 'vitals',
  /** Emergency work on a rest day, one row per day; see core/balance/work. */
  extraWork: 'extraWork',
} as const;
export const VALUES = {
  habitLimit: 'habitLimit',
  /** True once the person put their habits in an order of their own; until then reminders decide. */
  habitsByHand: 'habitsByHand',
  petName: 'petName',
  petColor: 'petColor',
  petHidden: 'petHidden',
  /** The day the burnout forecast last read strained or at risk; the pet rests with you that day. */
  petRestsOn: 'petRestsOn',
  dayLogOn: 'dayLogOn',
  compassOn: 'compassOn',
  planOn: 'planOn',
  planCap: 'planCap',
  bodyOn: 'bodyOn',
  targetEndurance: 'targetEndurance',
  targetStrength: 'targetStrength',
  targetMobility: 'targetMobility',
  attentionOn: 'attentionOn',
  reflectOn: 'reflectOn',
  birthYear: 'birthYear',
  /** The VO2 max aimed for. The reading itself only comes from Health Connect. */
  vo2Goal: 'vo2Goal',
  moneyOn: 'moneyOn',
  readingOn: 'readingOn',
  peopleOn: 'peopleOn',
  /** True when the day's energy schedule shows on Today. */
  energyOn: 'energyOn',
  /** True when the calm card (breathing, stretch and yoga) shows on Today. */
  calmOn: 'calmOn',
  /** The person's profile as JSON; see core/persona. */
  persona: 'persona',
  /** Height and weight as JSON, both optional; see core/wellbeing. */
  bodySize: 'bodySize',
  /** True when slip predictions and the check-in guess are turned off. */
  predictOff: 'predictOff',
  /** True when the experimental on-phone AI may reword predictions. */
  aiOn: 'aiOn',
  /** True when reminders keep to the set time and wording instead of learning. */
  learnRemindersOff: 'learnRemindersOff',
  /** True when the app doesn't ask about the Life areas; see core/reminders/life. */
  lifeAsksOff: 'lifeAsksOff',
  /** True when focus support shows one habit at a time on Today; see core/adhd. */
  adhdOn: 'adhdOn',
  /** The person's reward menu for focus support, as a JSON array of text. */
  adhdRewards: 'adhdRewards',
  /** True when the work-life balance part reads work load; see core/balance. */
  balanceOn: 'balanceOn',
  /** Working hours and days as JSON; see core/balance/work. */
  workHours: 'workHours',
  /** The focus timer's sound scene: rain, forest, waves or off; see ui/focus/sound. */
  focusSound: 'focusSound',
  /** The day the person closed the pet's suggestion. */
  forNowClosed: 'forNowClosed',
  /** What counts on Today as a JSON array (sleep, steps, heart, calm, focus); see core/charge. */
  pulseCounts: 'pulseCounts',
  /** True once the pet has asked when the day starts and ends; it asks once. */
  dayAsked: 'dayAsked',
} as const;

function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

export function habitToRow(habit: Omit<Habit, 'id'>): Row {
  return {
    name: habit.name,
    emoji: habit.emoji,
    identity: habit.identity,
    cue: habit.cue,
    place: habit.place,
    tiny: habit.tiny,
    reason: habit.reason,
    steps: JSON.stringify(habit.steps),
    health: habit.health,
    timeOfDay: habit.timeOfDay,
    kind: habit.kind,
    target: habit.target,
    unit: habit.unit,
    schedule: JSON.stringify(habit.schedule),
    reminders: JSON.stringify(habit.reminders),
    startDay: habit.startDay,
    archived: habit.archived,
    order: habit.order,
    // Left out when there are none, so saving the form never clears them.
    ...(habit.insteadId ? { insteadId: habit.insteadId } : {}),
    ...(habit.pact ? { pact: JSON.stringify(habit.pact) } : {}),
  };
}

export function rowToHabit(id: string, row: Row, today: DayKey): Habit {
  return normaliseHabit(
    id,
    {
      ...row,
      schedule: parseJson(row.schedule),
      reminders: parseJson(row.reminders),
      steps: parseJson(row.steps),
      pact: parseJson(row.pact),
    },
    today,
  );
}

/** All habits with a name, in a stable order. */
export function tableToHabits(table: Table, today: DayKey): Habit[] {
  return Object.entries(table)
    .map(([id, row]) => rowToHabit(id, row, today))
    .filter((h) => h.name.length > 0)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function checkInId(habitId: string, day: DayKey, device: string): string {
  return `${habitId}|${day}|${device}`;
}

export function restId(habitId: string, day: DayKey): string {
  return `${habitId}|${day}`;
}

export function tableToCheckIns(table: Table): CheckIn[] {
  const out: CheckIn[] = [];
  for (const row of Object.values(table)) {
    const { habitId, day, device, amount, tiny, at } = row;
    if (typeof habitId !== 'string' || !isDayKey(day) || typeof device !== 'string') continue;
    out.push({
      habitId,
      day,
      device,
      amount: typeof amount === 'number' && Number.isFinite(amount) ? Math.max(0, amount) : 0,
      tiny: tiny === true,
      at: typeof at === 'number' && Number.isFinite(at) ? at : 0,
    });
  }
  return out;
}

export function tableToRests(table: Table): RestDay[] {
  const out: RestDay[] = [];
  for (const row of Object.values(table)) {
    if (typeof row.habitId === 'string' && isDayKey(row.day)) out.push({ habitId: row.habitId, day: row.day });
  }
  return out;
}

/** Weekly reviews, one row per reviewed week, keyed by the week's first day. */
export function reviewToRow(review: WeekReview): Row {
  return { day: review.day, oneThing: review.oneThing, note: review.note };
}

export function tableToReviews(table: Table): WeekReview[] {
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
  const out: WeekReview[] = [];
  for (const [weekStart, row] of Object.entries(table)) {
    if (!isDayKey(weekStart) || !isDayKey(row.day)) continue;
    out.push({
      weekStart,
      day: row.day,
      oneThing: text(row.oneThing, MAX_ONE_THING_LENGTH),
      note: text(row.note, MAX_REVIEW_NOTE_LENGTH),
    });
  }
  return out.sort((a, b) => (a.weekStart < b.weekStart ? -1 : a.weekStart > b.weekStart ? 1 : 0));
}

/** Focus sessions, one row per session, keyed by `${device}|${start}`. */
export function sessionToRow(session: FocusSession): Row {
  const row: Row = { habitId: session.habitId, day: session.day, start: session.start, minutes: session.minutes, device: session.device };
  if (session.flow) row.flow = session.flow;
  if (session.craft) row.craft = session.craft;
  return row;
}

export function tableToSessions(table: Table): FocusSession[] {
  const out: FocusSession[] = [];
  for (const [id, row] of Object.entries(table)) {
    const session = normaliseSession(id, row);
    if (session) out.push(session);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Urges and slips for habits being quit, one row each, keyed by `${device}|${at}`. */
export function urgeToRow(urge: Urge): Row {
  return { habitId: urge.habitId, day: urge.day, at: urge.at, device: urge.device, slipped: urge.slipped, trigger: urge.trigger };
}

export function tableToUrges(table: Table): Urge[] {
  const out: Urge[] = [];
  for (const [id, row] of Object.entries(table)) {
    const urge = normaliseUrge(id, row);
    if (urge) out.push(urge);
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The daily one thing, one row per day, keyed by the day. */
export function dailyToRow(item: DailyOne): Row {
  return { text: item.text, frog: item.frog, doneAt: item.doneAt };
}

export function tableToDailies(table: Table): DailyOne[] {
  const out: DailyOne[] = [];
  for (const [day, row] of Object.entries(table)) {
    const item = normaliseDaily(day, row);
    if (item) out.push(item);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** The daily check-in, one row per day, keyed by the day. Each field is its own cell. */
export function dayLogToRow(log: DayLog): Row {
  return { mood: log.mood, energy: log.energy, sleep: log.sleep, word: log.word };
}

export function tableToDayLogs(table: Table): DayLog[] {
  const out: DayLog[] = [];
  for (const [day, row] of Object.entries(table)) {
    const log = normaliseDayLog(day, row);
    if (log) out.push(log);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** Life areas, one row each, keyed by a random id. Only the first six count. */
export function areaToRow(area: Omit<LifeArea, 'id'>): Row {
  return { name: area.name, emoji: area.emoji, order: area.order };
}

export function tableToAreas(table: Table): LifeArea[] {
  const out: LifeArea[] = [];
  for (const [id, row] of Object.entries(table)) {
    const area = normaliseArea(id, row);
    if (area) out.push(area);
  }
  return sortAreas(out).slice(0, MAX_AREAS);
}

/** The year's and the quarter's aims, keyed by "2026" or "2026-Q4". */
export function aimToRow(aim: Aim): Row {
  return { text: aim.text, areaId: aim.areaId, doneAt: aim.doneAt };
}

export function tableToAims(table: Table): Aim[] {
  const out: Aim[] = [];
  for (const [period, row] of Object.entries(table)) {
    const aim = normaliseAim(period, row);
    if (aim) out.push(aim);
  }
  return out.sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0));
}

/** Which area each habit serves, keyed by the habit's id. Kept apart from the habit so linking never touches it. */
export function tableToHabitAreas(table: Table): Map<string, string> {
  const out = new Map<string, string>();
  for (const [habitId, row] of Object.entries(table)) {
    if (typeof row.areaId === 'string' && row.areaId) out.set(habitId, row.areaId);
  }
  return out;
}

/** Planned tasks and the inbox, one row each, keyed by a random id. Each field is its own cell. */
export function planItemToRow(item: PlanItem): Row {
  return {
    text: item.text,
    day: item.day,
    start: item.start,
    minutes: item.minutes,
    deep: item.deep,
    doneAt: item.doneAt,
    areaId: item.areaId,
    createdAt: item.createdAt,
    ...(item.urgent === undefined ? {} : { urgent: item.urgent, important: item.important === true }),
  };
}

export function tableToPlanItems(table: Table): PlanItem[] {
  const out: PlanItem[] = [];
  for (const [id, row] of Object.entries(table)) {
    const item = normalisePlanItem(id, row);
    if (item) out.push(item);
  }
  return out.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

/** Movement and breathing, one row each. A row from Health is keyed `health|day` so a later read replaces it. */
export function moveToRow(move: Move): Row {
  return { day: move.day, kind: move.kind, minutes: move.minutes, at: move.at };
}

export function tableToMoves(table: Table): Move[] {
  const out: Move[] = [];
  for (const [id, row] of Object.entries(table)) {
    const move = normaliseMove(id, row);
    if (move) out.push(move);
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.at - b.at || a.id.localeCompare(b.id));
}

/** Planned rest days for the whole of you, keyed by day. */
export function tableToRestDays(table: Table): Set<DayKey> {
  const out = new Set<DayKey>();
  for (const [id, row] of Object.entries(table)) if (isDayKey(id) && row.day === id) out.add(id);
  return out;
}

/** The phone-time intention, how it went and the offline block, one row per day. */
export function attentionToRow(day: AttentionDay): Row {
  return { phoneLimit: day.phoneLimit, kept: day.kept, offlineStart: day.offlineStart, offlineMinutes: day.offlineMinutes };
}

export function tableToAttention(table: Table): AttentionDay[] {
  const out: AttentionDay[] = [];
  for (const [id, row] of Object.entries(table)) {
    const day = normaliseAttentionDay(id, row);
    if (day) out.push(day);
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

export function distractionToRow(d: Distraction): Row {
  return { day: d.day, at: d.at, trigger: d.trigger, text: d.text };
}

export function tableToDistractions(table: Table): Distraction[] {
  const out: Distraction[] = [];
  for (const [id, row] of Object.entries(table)) {
    const d = normaliseDistraction(id, row);
    if (d) out.push(d);
  }
  return out.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

/** The evening answers, one row per day. */
export function reflectionToRow(r: Reflection): Row {
  return { prompt: r.prompt, text: r.text };
}

export function tableToReflections(table: Table): Reflection[] {
  const out: Reflection[] = [];
  for (const [id, row] of Object.entries(table)) {
    const r = normaliseReflection(id, row);
    if (r) out.push(r);
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

export function undoneToRow(item: UndoneItem): Row {
  return { text: item.text, at: item.at };
}

export function tableToUndone(table: Table): UndoneItem[] {
  const out: UndoneItem[] = [];
  for (const [id, row] of Object.entries(table)) {
    const item = normaliseUndone(id, row);
    if (item) out.push(item);
  }
  return out.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

/** The monthly look back at money, one row per month. */
export function moneyMonthToRow(m: MoneyMonth): Row {
  return { well: m.well, regret: m.regret, change: m.change };
}

export function tableToMoneyMonths(table: Table): MoneyMonth[] {
  const out: MoneyMonth[] = [];
  for (const [id, row] of Object.entries(table)) {
    const m = normaliseMoneyMonth(id, row);
    if (m) out.push(m);
  }
  return out.sort((a, b) => a.month.localeCompare(b.month));
}

export function bookToRow(b: Book): Row {
  const row: Row = {
    title: b.title,
    author: b.author,
    status: b.status,
    startedOn: b.startedOn,
    finishedOn: b.finishedOn,
    createdAt: b.createdAt,
  };
  if (b.level) row.level = b.level;
  return row;
}

export function tableToBooks(table: Table): Book[] {
  const out: Book[] = [];
  for (const [id, row] of Object.entries(table)) {
    const b = normaliseBook(id, row);
    if (b) out.push(b);
  }
  return out.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

export function highlightToRow(h: Highlight): Row {
  return {
    bookId: h.bookId,
    day: h.day,
    text: h.text,
    note: h.note,
    areaId: h.areaId,
    ...(h.aim ? { aim: h.aim } : {}),
    ...(h.seenOn ? { seenOn: h.seenOn, step: h.step ?? 0 } : {}),
  };
}

export function tableToHighlights(table: Table): Highlight[] {
  const out: Highlight[] = [];
  for (const [id, row] of Object.entries(table)) {
    const h = normaliseHighlight(id, row);
    if (h) out.push(h);
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
}

/** Days you read, one row per book and day. */
export function tableToReadDays(table: Table): ReadDay[] {
  const out: ReadDay[] = [];
  for (const row of Object.values(table)) {
    const d = normaliseReadDay(row);
    if (d) out.push(d);
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.bookId.localeCompare(b.bookId));
}

/** Gentle seasons, oldest first. */
export function pauseToRow(p: Pause): Row {
  return { from: p.from, to: p.to, reason: p.reason, note: p.note };
}

export function tableToPauses(table: Table): Pause[] {
  const out: Pause[] = [];
  for (const [id, row] of Object.entries(table)) {
    const p = normalisePause(id, row);
    if (p) out.push(p);
  }
  return out.sort((a, b) => a.from.localeCompare(b.from) || a.id.localeCompare(b.id));
}

export function personToRow(p: Person): Row {
  return { name: p.name, every: p.every, close: p.close, note: p.note, since: p.since };
}

export function tableToPeople(table: Table): Person[] {
  const out: Person[] = [];
  for (const [id, row] of Object.entries(table)) {
    const p = normalisePerson(id, row);
    if (p) out.push(p);
  }
  return out.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function contactToRow(c: Contact): Row {
  return { personId: c.personId, day: c.day, kind: c.kind };
}

export function tableToContacts(table: Table): Contact[] {
  const out: Contact[] = [];
  for (const [id, row] of Object.entries(table)) {
    const c = normaliseContact(id, row);
    if (c) out.push(c);
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
}

export function noteToRow(n: Note): Row {
  return { kind: n.kind, day: n.day, text: n.text, tag: n.tag, done: n.done };
}

export function tableToNotes(table: Table): Note[] {
  const out: Note[] = [];
  for (const [id, row] of Object.entries(table)) {
    const n = normaliseNote(id, row);
    if (n) out.push(n);
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
}

export function resetToRow(r: Reset): Row {
  return { from: r.from, days: r.days, stimuli: r.stimuli.join(','), barrier: r.barrier, stopped: r.stopped };
}

export function tableToResets(table: Table): Reset[] {
  const out: Reset[] = [];
  for (const [id, row] of Object.entries(table)) {
    const r = normaliseReset(id, row);
    if (r) out.push(r);
  }
  return out.sort((a, b) => a.from.localeCompare(b.from) || a.id.localeCompare(b.id));
}
