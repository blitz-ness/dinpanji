/**
 * Short, gentle yoga and stretch routines to calm the mind or reset focus.
 * Each is a list of poses with how long to hold them; a pose done on both
 * sides is held once per side. Nothing here needs a mat except where a pose
 * is on the floor, and every routine but the intervals fits in under eight minutes.
 */

export const POSES = [
  'neckStretch',
  'shoulderRolls',
  'seatedTwist',
  'chestOpener',
  'seatedFold',
  'eyeRest',
  'childPose',
  'catCow',
  'supineTwist',
  'legsUpWall',
  'corpse',
  'mountainReach',
  'sideBend',
  'forwardFold',
  'lowLunge',
  'downDog',
  'treePose',
  'butterfly',
  'happyBaby',
  'heelToToe',
  'oneLeg',
  'heelRaise',
  'legSwing',
  'sitStand',
  'march',
  'stepJack',
  'squat',
  'fastFeet',
  'slowDown',
  'warmUp',
  'goHard',
  'goEasy',
] as const;
export type Pose = (typeof POSES)[number];

export interface RoutineStep {
  pose: Pose;
  seconds: number;
  /** Held once on each side, left first. */
  sides?: boolean;
}

export const ROUTINES = {
  /** At a desk, in a chair: for stiff shoulders and a tired head between blocks of work. */
  desk: [
    { pose: 'neckStretch', seconds: 30, sides: true },
    { pose: 'shoulderRolls', seconds: 40 },
    { pose: 'seatedTwist', seconds: 30, sides: true },
    { pose: 'chestOpener', seconds: 40 },
    { pose: 'seatedFold', seconds: 40 },
    { pose: 'eyeRest', seconds: 30 },
  ],
  /** Standing, before focused work: balance poses ask for steady attention. */
  focus: [
    { pose: 'mountainReach', seconds: 30 },
    { pose: 'treePose', seconds: 30, sides: true },
    { pose: 'forwardFold', seconds: 30 },
    { pose: 'shoulderRolls', seconds: 30 },
  ],
  /** On the floor, slow and low, for a busy or anxious mind. */
  calm: [
    { pose: 'childPose', seconds: 60 },
    { pose: 'catCow', seconds: 60 },
    { pose: 'supineTwist', seconds: 45, sides: true },
    { pose: 'legsUpWall', seconds: 120 },
    { pose: 'corpse', seconds: 90 },
  ],
  /** A gentle wake-up for the whole body. */
  morning: [
    { pose: 'mountainReach', seconds: 40 },
    { pose: 'sideBend', seconds: 30, sides: true },
    { pose: 'forwardFold', seconds: 40 },
    { pose: 'lowLunge', seconds: 40, sides: true },
    { pose: 'downDog', seconds: 45 },
    { pose: 'catCow', seconds: 45 },
  ],
  /** Before bed, everything on the floor and nothing that wakes you up. */
  sleep: [
    { pose: 'butterfly', seconds: 60 },
    { pose: 'seatedFold', seconds: 60 },
    { pose: 'supineTwist', seconds: 45, sides: true },
    { pose: 'happyBaby', seconds: 45 },
    { pose: 'legsUpWall', seconds: 90 },
  ],
  /** Beside a wall: standing steady is what keeps people from falling later in life (Outlive). */
  balance: [
    { pose: 'heelToToe', seconds: 30, sides: true },
    { pose: 'heelRaise', seconds: 40 },
    { pose: 'oneLeg', seconds: 30, sides: true },
    { pose: 'legSwing', seconds: 30, sides: true },
    { pose: 'sitStand', seconds: 40 },
  ],
  /** Three minutes to get the heart going right before something hard (Spark). */
  burst: [
    { pose: 'march', seconds: 40 },
    { pose: 'stepJack', seconds: 40 },
    { pose: 'squat', seconds: 35 },
    { pose: 'fastFeet', seconds: 35 },
    { pose: 'slowDown', seconds: 30 },
  ],
  /** Four times four minutes hard, the usual session for raising VO2 max (Outlive). */
  intervals: [
    { pose: 'warmUp', seconds: 300 },
    { pose: 'goHard', seconds: 240 },
    { pose: 'goEasy', seconds: 180 },
    { pose: 'goHard', seconds: 240 },
    { pose: 'goEasy', seconds: 180 },
    { pose: 'goHard', seconds: 240 },
    { pose: 'goEasy', seconds: 180 },
    { pose: 'goHard', seconds: 240 },
    { pose: 'slowDown', seconds: 300 },
  ],
} as const satisfies Record<string, readonly RoutineStep[]>;

export type Routine = keyof typeof ROUTINES;
export const ROUTINE_KEYS = Object.keys(ROUTINES) as Routine[];

/** What a routine counts as in the week: the two that raise the heart rate are endurance. */
export function routineKind(routine: Routine): 'endurance' | 'mobility' {
  return routine === 'burst' || routine === 'intervals' ? 'endurance' : 'mobility';
}

export function isRoutine(value: unknown): value is Routine {
  return typeof value === 'string' && Object.hasOwn(ROUTINES, value);
}

/** One hold: a pose, on one side or none, for some seconds. */
export interface Hold {
  pose: Pose;
  side: 'left' | 'right' | null;
  seconds: number;
}

/** The routine as the holds done one after another, both sides spelled out. */
export function holdsOf(routine: Routine): Hold[] {
  return ROUTINES[routine].flatMap((step: RoutineStep): Hold[] =>
    step.sides
      ? [
          { pose: step.pose, side: 'left', seconds: step.seconds },
          { pose: step.pose, side: 'right', seconds: step.seconds },
        ]
      : [{ pose: step.pose, side: null, seconds: step.seconds }],
  );
}

export function routineSeconds(routine: Routine): number {
  return holdsOf(routine).reduce((s, h) => s + h.seconds, 0);
}

/** Whole minutes, rounded up, to show beside a routine. */
export function routineMinutes(routine: Routine): number {
  return Math.ceil(routineSeconds(routine) / 60);
}

export interface RoutineStatus {
  /** Index into holdsOf(routine); equal to its length once finished. */
  index: number;
  hold: Hold | null;
  next: Hold | null;
  /** Whole seconds left in this hold, counting down to 1. */
  secondsLeft: number;
  /** How far through this hold, 0 to 1. */
  progress: number;
  finished: boolean;
}

/** Where a routine is after `elapsedMs` of holding (pauses already left out by the caller). */
export function routineAt(routine: Routine, elapsedMs: number): RoutineStatus {
  const holds = holdsOf(routine);
  let within = Math.max(0, elapsedMs);
  for (let i = 0; i < holds.length; i++) {
    const ms = holds[i]!.seconds * 1000;
    if (within < ms) {
      return {
        index: i,
        hold: holds[i]!,
        next: holds[i + 1] ?? null,
        secondsLeft: Math.ceil((ms - within) / 1000),
        progress: within / ms,
        finished: false,
      };
    }
    within -= ms;
  }
  return { index: holds.length, hold: null, next: null, secondsLeft: 0, progress: 1, finished: true };
}

/** Milliseconds from the start of the routine to the start of hold `index`, for skipping ahead. */
export function startOfHold(routine: Routine, index: number): number {
  return holdsOf(routine)
    .slice(0, Math.max(0, index))
    .reduce((s, h) => s + h.seconds * 1000, 0);
}
