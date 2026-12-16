/**
 * What the pet says on Today. It has one speech bubble, so this picks the single most useful thing
 * for now; "Not now" closes it and the next one in line gets its turn. It never scolds.
 */
import type { ForNowKind } from '../charge/forNow';

export type BubbleKind =
  | 'focusRunning'
  | 'season'
  | 'start'
  | 'welcomeBack'
  | 'windDown'
  | 'rest'
  | 'slip'
  | 'log'
  | 'checkIn'
  | 'focus'
  | 'question'
  | 'review'
  | 'yourDay'
  | 'allDone'
  | 'mood';

export interface BubbleFacts {
  hour: number;
  focusRunning: boolean;
  /** A gentle season is on today. */
  inSeason: boolean;
  /** Active habits, due today or not. */
  habits: number;
  welcomeBack: boolean;
  forNow: ForNowKind | null;
  /** A habit the model thinks is likely to slip today. */
  slip: boolean;
  /** Now is a good moment to log something in one of the other Life areas. */
  logDue: boolean;
  /** The daily check-in is on and has no mood for today yet. */
  checkInDue: boolean;
  /** The evening question is on and has no answer yet. */
  questionDue: boolean;
  reviewDue: boolean;
  /** The day's start and end are still guesses, and it is time to ask. */
  dayUnknown: boolean;
  due: number;
  done: number;
}

export function bubbleFor(x: BubbleFacts, closed: readonly BubbleKind[] = []): BubbleKind {
  const line: [BubbleKind, boolean][] = [
    ['focusRunning', x.focusRunning],
    ['season', x.inSeason],
    ['start', x.habits === 0],
    ['welcomeBack', x.welcomeBack],
    ['windDown', x.forNow === 'windDown'],
    ['rest', x.forNow === 'rest'],
    ['slip', x.slip],
    ['log', x.logDue],
    ['checkIn', x.checkInDue && x.hour >= 5],
    ['focus', x.forNow === 'focus'],
    ['question', x.questionDue && x.hour >= 18],
    ['review', x.reviewDue],
    ['yourDay', x.dayUnknown],
    ['allDone', x.due > 0 && x.done >= x.due],
  ];
  return line.find(([kind, fits]) => fits && !closed.includes(kind))?.[0] ?? 'mood';
}
