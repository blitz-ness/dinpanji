import type { DayKey } from '../dates';
import type { DailyOne } from '../daily/daily';
import type { Aim, LifeArea } from '../compass/compass';
import type { DayLog } from '../daylog/daylog';
import type { MoneyMonth } from '../money/money';
import type { Book, Highlight, ReadDay } from '../reading/reading';
import type { Pause } from '../pause/pause';
import type { Note } from '../notes/notes';
import type { Reset } from '../reset/reset';
import type { Contact, Person } from '../people/people';
import type { AttentionDay, Distraction } from '../attention/attention';
import type { Move } from '../body/body';
import type { Reflection, UndoneItem } from '../reflect/reflect';
import type { PlanItem } from '../plan/plan';
import type { WeekReview } from '../habits/review';
import type { HabitKind } from '../habits/types';

/** Where a file came from, as far as the reader can tell. */
export type ImportSource = 'dinpanji' | 'loop' | 'habitify' | 'json' | 'csv';

/** A habit found in a file. Habits are matched to yours by name. */
export interface ImportedHabit {
  name: string;
  kind: HabitKind;
  target: number;
  unit: string;
  archived: boolean;
  /** Everything else Dinpanji's own JSON keeps about a habit, read again through the normaliser. */
  details?: Record<string, unknown>;
}

/** The total for one habit on one day. */
export interface ImportedDay {
  /** The habit's name, as in `ImportedHabit.name`. */
  habit: string;
  day: DayKey;
  amount: number;
  tiny: boolean;
}

/** A focus session from a Dinpanji export; `habit` is the habit's name, or '' for focus time on its own. */
export interface ImportedFocus {
  habit: string;
  day: DayKey;
  start: number;
  minutes: number;
  device: string;
  /** How absorbed it felt, 1 to 5, when rated. */
  flow?: number;
  craft?: number;
}

/** An urge or slip from a Dinpanji export, for the habit with this name. */
export interface ImportedUrge {
  habit: string;
  day: DayKey;
  at: number;
  device: string;
  slipped: boolean;
  trigger: string;
}

export interface ImportedRest {
  habit: string;
  day: DayKey;
}

/** Everything read from the chosen files, before anything is saved. */
export interface ImportPlan {
  source: ImportSource;
  habits: ImportedHabit[];
  days: ImportedDay[];
  rests: ImportedRest[];
  reviews: WeekReview[];
  focus: ImportedFocus[];
  urges: ImportedUrge[];
  dailies: DailyOne[];
  dayLogs: DayLog[];
  lifeAreas: LifeArea[];
  /** Aims, with areaId naming an area in lifeAreas. */
  aims: Aim[];
  /** Habit names and the id of the area in lifeAreas each serves. */
  habitAreas: { habit: string; areaId: string }[];
  /** Tasks and inbox items, with areaId naming an area in lifeAreas. */
  planItems: PlanItem[];
  /** Movement and breathing, keyed by id so importing twice adds them once. */
  moves: Move[];
  /** Planned rest days for the whole of you. */
  bodyRests: DayKey[];
  attention: AttentionDay[];
  distractions: Distraction[];
  reflections: Reflection[];
  undone: UndoneItem[];
  /** 0 when the file has none. */
  birthYear: number;
  /** The VO2 max aimed for, or 0. */
  vo2Goal: number;
  moneyMonths: MoneyMonth[];
  /** Books keep their ids; highlights name a book and an area in lifeAreas. */
  books: Book[];
  highlights: Highlight[];
  readDays: ReadDay[];
  /** Gentle seasons, people and times in touch keep their ids. */
  pauses: Pause[];
  people: Person[];
  contacts: Contact[];
  /** Book notes and dopamine resets keep their ids. */
  notes: Note[];
  resets: Reset[];
  /** Rows that had no readable date or habit. */
  skippedRows: number;
}

export type ImportProblem =
  /** Not a file this reader knows, or no habit data in it. */
  | 'unknown'
  /** A Dinpanji file from a newer version of the app. */
  | 'newer'
  /** Loop's Scores.csv holds scores, not check-ins. */
  | 'scores'
  /** Over the size limits. */
  | 'tooBig';

export type ImportRead = { ok: true; plan: ImportPlan } | { ok: false; problem: ImportProblem };

/** A file as text, with the name it had (a path inside a zip file keeps its folders). */
export interface ImportFile {
  name: string;
  text: string;
}

export const MAX_IMPORT_ROWS = 500_000;
export const MAX_IMPORT_HABITS = 200;
