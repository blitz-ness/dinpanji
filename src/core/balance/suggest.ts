/**
 * What to try this week, from where the forecast stands and what pushed
 * strain up. One suggestion answers the biggest reason, the rest fit the
 * state, three at most. Each points to the part of Dinpanji that helps, where
 * there is one.
 *
 * - Steady: a shutdown routine at the end of the work day and one day fully
 *   off (detachment, Sonnentag & Fritz 2007; Wendsche & Lohmann-Haislah
 *   2017).
 * - Stretched: a short break every 60 to 90 minutes (Albulescu et al. 2022:
 *   less fatigue, d = 0.35, more vigor, d = 0.36), and something in the
 *   evening that takes your mind off work: a walk, a hobby, breathing.
 * - Strained: lighter habit targets, a meeting-free block, sleep first, time
 *   with people, gentle yoga.
 * - At risk: a gentle season so habits rest, the pet rests with you, and a
 *   doctor or counsellor.
 */
import type { BalanceState, Feature } from './model';

export const SUGGESTIONS = [
  'shutdown',
  'dayOff',
  'microBreaks',
  'detach',
  'eveningsOff',
  'gapsBetween',
  'screensOff',
  'walk',
  'lighter',
  'meetingFree',
  'sleepFirst',
  'people',
  'yoga',
  'gentleSeason',
  'talk',
] as const;
export type Suggestion = (typeof SUGGESTIONS)[number];

/** Where in the app a suggestion can be started. */
export type SuggestionRoute = '/breathe' | '/stretch' | '/pause' | '/people' | '/review' | '/body';
export const SUGGESTION_ROUTE: Partial<Record<Suggestion, SuggestionRoute>> = {
  detach: '/breathe',
  walk: '/body',
  lighter: '/review',
  people: '/people',
  yoga: '/stretch',
  gentleSeason: '/pause',
};

const BY_STATE: Record<BalanceState, Suggestion[]> = {
  steady: ['shutdown', 'dayOff'],
  stretched: ['microBreaks', 'detach', 'shutdown'],
  strained: ['lighter', 'meetingFree', 'sleepFirst', 'people', 'yoga'],
  atRisk: ['talk', 'gentleSeason', 'sleepFirst'],
};

const FOR_REASON: Partial<Record<Feature, Suggestion>> = {
  meetings: 'meetingFree',
  chain: 'gapsBetween',
  span: 'shutdown',
  workApps: 'shutdown',
  after: 'eveningsOff',
  late: 'screensOff',
  stretch: 'microBreaks',
  sleep: 'sleepFirst',
  move: 'walk',
  mood: 'people',
  energy: 'detach',
};

export const MAX_SUGGESTIONS = 3;

export function suggestionsFor(state: BalanceState, reasons: readonly { feature: Feature }[]): Suggestion[] {
  const out: Suggestion[] = [];
  const add = (s: Suggestion | undefined) => {
    if (s && !out.includes(s) && out.length < MAX_SUGGESTIONS) out.push(s);
  };
  // At risk, talking to someone always comes first.
  if (state === 'atRisk') add('talk');
  add(reasons[0] ? FOR_REASON[reasons[0].feature] : undefined);
  for (const s of BY_STATE[state]) add(s);
  return out;
}

/** The pet rests with you on days the forecast reads strained or at risk. */
export function petRests(state: BalanceState | null): boolean {
  return state === 'strained' || state === 'atRisk';
}
