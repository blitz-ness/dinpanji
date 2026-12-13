/**
 * The shared starting point for the on-phone models: weights learned offline from a public dataset of many people,
 * themselves started from the research weights, so a new person's models begin from what many others' data showed
 * and then tune to them (ADR 0036). Nothing about the person ever leaves the phone; the weights only travel the
 * other way, inside the app.
 */
import { SHARED_WEIGHTS } from './sharedWeights';

export interface SharedWeights {
  /** Where the weights were learned, for the credit shown in the app and the docs. */
  dataset: string;
  /** How many people the training data held. */
  people: number;
  /** When they were trained, as YYYY-MM-DD. */
  trained: string;
  /** Slip model weights by feature name, and its bias; features missing here keep the research weight. */
  slip?: Readonly<Record<string, number>>;
  slipBias?: number;
  /** Check-in guess weights, in the order of dayGuess's features. */
  energy?: readonly number[];
  mood?: readonly number[];
}

const LIMIT = 10;

function finite(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= LIMIT;
}

/** Keeps only well-formed parts, so a bad training run can never break the app; null when nothing usable is left. */
export function cleanShared(raw: SharedWeights | null, guessLength: number): SharedWeights | null {
  if (!raw || typeof raw.dataset !== 'string' || !raw.dataset || !(raw.people > 0)) return null;
  const vector = (v: readonly number[] | undefined) => (Array.isArray(v) && v.length === guessLength && v.every(finite) ? v : undefined);
  const slip =
    raw.slip && typeof raw.slip === 'object' ? Object.fromEntries(Object.entries(raw.slip).filter(([, v]) => finite(v))) : undefined;
  const out: SharedWeights = {
    dataset: raw.dataset,
    people: raw.people,
    trained: typeof raw.trained === 'string' ? raw.trained : '',
    slip: slip && Object.keys(slip).length ? slip : undefined,
    slipBias: finite(raw.slipBias) ? raw.slipBias : undefined,
    energy: vector(raw.energy),
    mood: vector(raw.mood),
  };
  return out.slip || out.energy || out.mood ? out : null;
}

/** The shipped shared weights, cleaned once. */
export const SHARED: SharedWeights | null = cleanShared(SHARED_WEIGHTS, 9);
