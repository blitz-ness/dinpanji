/**
 * Kept highlights come back on spaced days with a question first (Make It Stick: recalling beats rereading, and
 * spacing beats cramming). Remembering moves one further out; forgetting starts it again, with nothing lost.
 */
import { addDays, type DayKey } from '../dates';
import type { Highlight } from './reading';

/** Days until a highlight comes back, by how many times in a row it was remembered. The last one repeats. */
export const RECALL_DAYS = [2, 7, 21, 60, 150] as const;
/** Few a day, so it never turns into homework. */
export const MAX_RECALLS = 3;

const lastStep = RECALL_DAYS.length - 1;
const daysAt = (step: number) => RECALL_DAYS[Math.min(step, lastStep)] ?? RECALL_DAYS[0];

export function recallDay(h: Highlight): DayKey {
  return addDays(h.seenOn ?? h.day, daysAt(h.step ?? 0));
}

/** What to ask about today, longest waiting first and, where it can, never the same book twice in a row. */
export function dueRecalls(highlights: readonly Highlight[], today: DayKey): Highlight[] {
  const room = MAX_RECALLS - highlights.filter((h) => h.seenOn === today).length;
  const waiting = highlights
    .filter((h) => recallDay(h) <= today)
    .sort((a, b) => recallDay(a).localeCompare(recallDay(b)) || a.id.localeCompare(b.id));
  const out: Highlight[] = [];
  while (out.length < room && waiting.length > 0) {
    const other = waiting.findIndex((h) => h.bookId !== out.at(-1)?.bookId);
    out.push(...waiting.splice(Math.max(0, other), 1));
  }
  return out;
}

/** What to store after an answer, and in how many days it comes back. */
export function answerRecall(h: Highlight, remembered: boolean, today: DayKey): { seenOn: DayKey; step: number; days: number } {
  const step = remembered ? Math.min((h.step ?? 0) + 1, lastStep) : 0;
  return { seenOn: today, step, days: daysAt(step) };
}

/** The first words, as a nudge. Nothing for a line so short that they would give it away. */
export function recallHint(text: string): string {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length < 5 ? '' : `${words.slice(0, Math.min(6, Math.floor(words.length / 3))).join(' ')} …`;
}
