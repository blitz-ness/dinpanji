import { describe, expect, it } from 'vitest';

import { checkInAct, faceFor, greeting, idleAct, pace, PET_ACTS } from './acts';
import { PET_MOODS } from './mood';

const ROLLS = [0, 0.2, 0.4, 0.6, 0.8, 0.999999, 1];
const CONDITIONS = ['lively', 'steady', 'tired', 'tender'] as const;

describe('idleAct', () => {
  it('always has something to do, in every mood and condition', () => {
    for (const mood of PET_MOODS)
      for (const condition of CONDITIONS)
        for (const roll of ROLLS) expect(PET_ACTS).toContain(idleAct(mood, condition, ['jog'], null, roll));
  });

  it('only stirs in its sleep and nods along while you focus, wherever it is', () => {
    for (const roll of ROLLS) {
      expect(idleAct('sleeping', 'lively', ['jog'], null, roll)).toBe('stir');
      expect(idleAct('focusing', 'lively', ['jog'], 'nod', roll)).toBe('nod');
    }
  });

  it('does what belongs to the page, but nothing wild when you are tired or low', () => {
    expect(idleAct('happy', 'steady', ['jog'], null, 0)).toBe('jog');
    for (const condition of ['tired', 'tender'] as const) {
      const seen = ROLLS.map((roll) => idleAct('happy', condition, ['jog', 'read'], null, roll));
      expect(seen).toContain('read');
      for (const wild of ['jog', 'dance', 'bounce', 'hop', 'clap']) expect(seen).not.toContain(wild);
    }
  });

  it('never does the same thing twice in a row', () => {
    for (const roll of ROLLS) expect(idleAct('happy', 'steady', ['jog'], 'jog', roll)).not.toBe('jog');
  });
});

describe('greeting', () => {
  it('suits the page and how you are, and lets a sleeper sleep', () => {
    expect(greeting('waiting', 'steady', [])).toBe('wave');
    expect(greeting('happy', 'lively', ['jog'])).toBe('jog');
    expect(greeting('happy', 'tired', ['jog'])).toBe('yawn');
    expect(greeting('happy', 'tender', ['jog'])).toBe('hug');
    expect(greeting('sleeping', 'lively', [])).toBeNull();
    expect(greeting('focusing', 'steady', [])).toBeNull();
  });
});

describe('pace', () => {
  it('is quick with energy, slow when tired and slowest asleep', () => {
    const paces = [pace('happy', 'lively'), pace('happy', 'steady'), pace('happy', 'tired'), pace('sleeping', 'lively')];
    expect([...paces].sort((a, b) => a - b)).toEqual(paces);
  });
});

describe('faceFor', () => {
  it('shows the mood when nothing is playing', () => {
    expect(faceFor('sleeping', null)).toBe('asleep');
    expect(faceFor('waiting', null)).toBe('calm');
    expect(faceFor('happy', null)).toBe('glad');
    expect(faceFor('resting', null)).toBe('calm');
  });

  it('shows how you are without ever looking sad', () => {
    expect(faceFor('waiting', null, 'lively')).toBe('glad');
    expect(faceFor('happy', null, 'tender')).toBe('calm');
    expect(faceFor('happy', 'hug', 'tender')).toBe('glad');
    expect(faceFor('sleeping', 'stir', 'lively')).toBe('asleep');
  });

  it('wakes up for a check-in, even at night', () => {
    expect(faceFor('sleeping', checkInAct(false))).toBe('joy');
    expect(faceFor('sleeping', checkInAct(true))).toBe('joy');
  });
});
