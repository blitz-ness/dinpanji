/**
 * Short notes from the books, kept in one table so each idea stays small:
 *
 * - ikigai: four answers and a purpose line (Ikigai: what you love, what you
 *   are good at, what the world needs, what you can be paid for).
 * - value: what you choose to care about (The Subtle Art of Not Giving a F*ck:
 *   pick a few good values, ones you control).
 * - friction: a small annoyance to fix one day (kaizen: remove small frictions).
 * - win: a moment you are proud of (Can't Hurt Me's cookie jar, The Progress
 *   Principle), shown again on a hard day.
 * - worry: sorted into "mine to act on" or "not mine" (the Stoics' dichotomy
 *   of control, The Courage to Be Disliked's separation of tasks).
 * - energy: something that gave or drained energy (the energy audit from
 *   The Power of Full Engagement and Feel-Good Productivity).
 * - season: a look back at one of the six Bengali seasons.
 * - challenge: one hard thing for the year (The Comfort Crisis's misogi);
 *   `done` once you did it.
 * - enough: what is enough for you (The Psychology of Money), one line.
 * - iam: who you are becoming, one line to read in the morning (The Miracle Morning).
 * - play: something you do only for the joy of it, one line; played: the minutes given to it on one day (Rest's deep play).
 * - date: this week's outing alone (The Artist's Way's artist date); `done` once you went.
 * - auto: the saving you have set to happen by itself, one line (I Will Teach You to Be Rich).
 * - craving: how strong the pull was on one day of a dopamine reset.
 *
 * Every kind uses `day`, `text`, `tag` and `done` in its own way; the
 * normaliser checks each, so a bad row from a file or a sync is dropped.
 */
import { addDays, daysBetween, isDayKey, startOfWeek, type DayKey } from '../dates';

export const NOTE_KINDS = [
  'ikigai',
  'value',
  'friction',
  'win',
  'worry',
  'energy',
  'season',
  'craving',
  'challenge',
  'enough',
  'later',
  'iam',
  'play',
  'played',
  'date',
  'auto',
] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
/** Kinds there is a single line of, ever. */
export type OneLine = 'enough' | 'later' | 'iam' | 'play' | 'auto';
/** The most play kept for one day, in minutes. */
export const MAX_PLAYED = 600;

export const IKIGAI_PARTS = ['love', 'good', 'need', 'paid', 'purpose'] as const;
export type IkigaiPart = (typeof IKIGAI_PARTS)[number];

/** Good values in Manson's sense: about how you act, within your control. */
export const VALUE_KEYS = [
  'honesty',
  'kindness',
  'courage',
  'health',
  'family',
  'learning',
  'faith',
  'creativity',
  'responsibility',
  'service',
  'patience',
  'gratitude',
] as const;
export type ValueKey = (typeof VALUE_KEYS)[number];
export const MAX_VALUES = 5;

export const WORRY_SIDES = ['mine', 'not'] as const;
export type WorrySide = (typeof WORRY_SIDES)[number];

export const ENERGY_SIDES = ['give', 'drain'] as const;
export type EnergySide = (typeof ENERGY_SIDES)[number];

export const MAX_NOTE_TEXT = 200;
/** An energy note is a short name for an activity, so the same ones can be counted. */
export const MAX_ENERGY_TEXT = 40;
export const MAX_FRICTIONS = 100;

export interface Note {
  id: string;
  kind: NoteKind;
  day: DayKey;
  text: string;
  /** The ikigai part, value key, worry side, energy side, season key, craving level, minutes played or the date's week. */
  tag: string;
  /** A friction fixed, or a worry acted on or let go. */
  done: boolean;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function cleanNoteText(kind: NoteKind, text: unknown): string {
  return clean(text, kind === 'energy' ? MAX_ENERGY_TEXT : MAX_NOTE_TEXT);
}

export const isNoteKind = (v: unknown): v is NoteKind => (NOTE_KINDS as readonly unknown[]).includes(v);
export const isIkigaiPart = (v: unknown): v is IkigaiPart => (IKIGAI_PARTS as readonly unknown[]).includes(v);
export const isValueKey = (v: unknown): v is ValueKey => (VALUE_KEYS as readonly unknown[]).includes(v);

/** The fixed id of a note there is only one of: one ikigai part, one value, one season's look back, one day's craving or play, one week's date. */
export function singleId(kind: NoteKind, tag: string, day?: DayKey): string | null {
  switch (kind) {
    case 'ikigai':
    case 'value':
    case 'season':
    case 'challenge':
    case 'date':
      return `${kind}-${tag}`;
    case 'enough':
    case 'later':
    case 'iam':
    case 'play':
    case 'auto':
      return kind;
    case 'craving':
    case 'played':
      return day ? `${kind}-${day}` : null;
    default:
      return null;
  }
}

function tagOk(kind: NoteKind, tag: string): boolean {
  switch (kind) {
    case 'ikigai':
      return isIkigaiPart(tag);
    case 'value':
      return isValueKey(tag);
    case 'worry':
      return (WORRY_SIDES as readonly string[]).includes(tag);
    case 'energy':
      return (ENERGY_SIDES as readonly string[]).includes(tag);
    case 'season':
      return /^\d{4}-(grishmo|borsha|shorot|hemonto|sheet|boshonto)$/.test(tag);
    case 'craving':
      return /^[1-5]$/.test(tag);
    case 'challenge':
      return /^\d{4}$/.test(tag);
    case 'date':
      return isDayKey(tag);
    case 'played':
      return /^[1-9]\d{0,2}$/.test(tag) && Number(tag) <= MAX_PLAYED;
    default:
      return tag === '';
  }
}

/** Kinds that mean nothing without words. */
const needsText = (kind: NoteKind) => kind !== 'value' && kind !== 'craving' && kind !== 'played';

export function normaliseNote(id: unknown, row: Record<string, unknown>): Note | null {
  if (typeof id !== 'string' || !id || !isNoteKind(row.kind) || !isDayKey(row.day)) return null;
  const kind = row.kind;
  const tag = typeof row.tag === 'string' ? row.tag : '';
  if (!tagOk(kind, tag)) return null;
  const fixed = singleId(kind, tag, row.day);
  if (fixed !== null && fixed !== id) return null;
  const text = cleanNoteText(kind, row.text);
  if (needsText(kind) && !text) return null;
  return { id, kind, day: row.day, text, tag, done: row.done === true };
}

export function notesOf(notes: Note[], kind: NoteKind): Note[] {
  return notes.filter((n) => n.kind === kind).sort((a, b) => (a.day === b.day ? a.id.localeCompare(b.id) : a.day < b.day ? 1 : -1));
}

/** The four ikigai answers and the purpose line, '' where not written yet. */
export function ikigaiOf(notes: Note[]): Record<IkigaiPart, string> {
  const out = { love: '', good: '', need: '', paid: '', purpose: '' };
  for (const n of notes) if (n.kind === 'ikigai' && isIkigaiPart(n.tag)) out[n.tag] = n.text;
  return out;
}

export function valuesOf(notes: Note[]): ValueKey[] {
  return VALUE_KEYS.filter((k) => notes.some((n) => n.kind === 'value' && n.tag === k));
}

/**
 * A win to remember on a hard day. The same one all day, a different one the
 * next: the pick moves with the day, so it never flickers while you look.
 */
export function winFor(notes: Note[], day: DayKey): Note | null {
  const wins = notesOf(notes, 'win').filter((n) => n.day < day);
  if (wins.length === 0) return null;
  const i = ((daysBetween('2026-01-01', day) % wins.length) + wins.length) % wins.length;
  return wins[i] ?? null;
}

export interface EnergyCount {
  /** The words as first written. */
  text: string;
  count: number;
}

/**
 * What gave and what drained energy over the last `days` days, most often
 * first. The same activity written with other capitals or spaces counts once.
 */
export function energyTop(notes: Note[], today: DayKey, days = 30, limit = 5): Record<EnergySide, EnergyCount[]> {
  const from = addDays(today, -(days - 1));
  const out: Record<EnergySide, EnergyCount[]> = { give: [], drain: [] };
  for (const side of ENERGY_SIDES) {
    const counts = new Map<string, EnergyCount>();
    for (const n of notes) {
      if (n.kind !== 'energy' || n.tag !== side || n.day < from || n.day > today) continue;
      const key = n.text.toLowerCase();
      const c = counts.get(key) ?? { text: n.text, count: 0 };
      c.count += 1;
      counts.set(key, c);
    }
    out[side] = [...counts.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text)).slice(0, limit);
  }
  return out;
}

/** Activities already written, newest first and each once, so a second tap can log one again. */
export function energyRecent(notes: Note[], side: EnergySide, limit = 6): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of notesOf(notes, 'energy')) {
    if (n.tag !== side || seen.has(n.text.toLowerCase())) continue;
    seen.add(n.text.toLowerCase());
    out.push(n.text);
    if (out.length === limit) break;
  }
  return out;
}

/** The outing planned for the week of `today`. Kept by the first day of its week, so a changed week start still finds it. */
export function dateOfWeek(notes: Note[], today: DayKey, weekStart: number): Note | null {
  const week = startOfWeek(today, weekStart);
  return notes.find((n) => n.kind === 'date' && startOfWeek(n.tag, weekStart) === week) ?? null;
}

/** Minutes of play since the week began. */
export function playedInWeek(notes: Note[], today: DayKey, weekStart: number): number {
  const from = startOfWeek(today, weekStart);
  return notes.reduce((sum, n) => (n.kind === 'played' && n.day >= from && n.day <= today ? sum + Number(n.tag) : sum), 0);
}
