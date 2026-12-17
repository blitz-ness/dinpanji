import { describe, expect, it } from 'vitest';

import { bubbleFor, type BubbleFacts, type BubbleKind } from './bubble';

const quiet: BubbleFacts = {
  hour: 10,
  focusRunning: false,
  inSeason: false,
  habits: 3,
  welcomeBack: false,
  forNow: null,
  slip: false,
  logDue: false,
  checkInDue: false,
  questionDue: false,
  reviewDue: false,
  dayUnknown: false,
  due: 3,
  done: 1,
};

describe('bubbleFor', () => {
  it('says how the pet is when nothing is waiting', () => {
    expect(bubbleFor(quiet)).toBe('mood');
  });

  it('leads a new person to their first habit', () => {
    expect(bubbleFor({ ...quiet, habits: 0, due: 0, done: 0 })).toBe('start');
  });

  it('never calls an empty day done', () => {
    expect(bubbleFor({ ...quiet, due: 0, done: 0 })).toBe('mood');
    expect(bubbleFor({ ...quiet, done: 3 })).toBe('allDone');
  });

  it('asks to log something when the moment fits, after a habit that may slip', () => {
    expect(bubbleFor({ ...quiet, logDue: true, checkInDue: true })).toBe('log');
    expect(bubbleFor({ ...quiet, logDue: true, slip: true })).toBe('slip');
  });

  it('moves to the next thing in line as each is closed, and ends on the mood', () => {
    const busy = {
      ...quiet,
      hour: 19,
      forNow: 'rest',
      slip: true,
      checkInDue: true,
      questionDue: true,
      reviewDue: true,
      dayUnknown: true,
      done: 3,
    } as const;
    const closed: BubbleKind[] = [];
    const said: BubbleKind[] = [];
    for (let i = 0; i < 8; i++) {
      const kind = bubbleFor(busy, closed);
      said.push(kind);
      closed.push(kind);
    }
    expect(said).toEqual(['rest', 'slip', 'checkIn', 'question', 'review', 'yourDay', 'allDone', 'mood']);
  });

  it('keeps the evening question for the evening, and lets you sleep', () => {
    expect(bubbleFor({ ...quiet, questionDue: true, hour: 17 })).toBe('mood');
    expect(bubbleFor({ ...quiet, checkInDue: true, hour: 2 })).toBe('mood');
  });
});
