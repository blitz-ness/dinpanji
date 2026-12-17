import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { minuteAt, setHour, tapDial, turnDial } from './dial';

const HOUR = { min: 1, max: 60 };
const DAY = { min: 0, max: 24 * 60 - 1 };

describe('the minute dial', () => {
  it('reads the minute under a finger', () => {
    expect([minuteAt(0, -10), minuteAt(10, 0), minuteAt(0, 10), minuteAt(-10, 0), minuteAt(-0.1, -100)]).toEqual([0, 15, 30, 45, 0]);
  });

  it('changes the hour and keeps the minutes', () => {
    expect(setHour(10 * 60 + 7, 18, DAY)).toBe(18 * 60 + 7);
    expect(setHour(45, 9, { min: 1, max: 180 })).toBe(180);
    expect(setHour(60, 0, { min: 1, max: 180 })).toBe(1);
  });

  it('goes straight to the minute touched, in the same hour', () => {
    expect(tapDial(5, 45, HOUR)).toBe(45);
    expect(tapDial(50, 0, HOUR)).toBe(60);
    expect(tapDial(10, 0, HOUR)).toBe(1);
    expect(tapDial(60, 20, HOUR)).toBe(20);
    expect(tapDial(13 * 60 + 45, 0, DAY)).toBe(13 * 60);
  });

  it('turns past the top into the next hour, and stops where the time ends', () => {
    expect(turnDial(8 * 60 + 58, 3, DAY)).toBe(9 * 60 + 3);
    expect(turnDial(9 * 60 + 2, 57, DAY)).toBe(8 * 60 + 57);
    expect(turnDial(58, 3, HOUR)).toBe(60);
    expect(turnDial(60, 5, HOUR)).toBe(60);
    expect(turnDial(60, 52, HOUR)).toBe(52);
    expect(turnDial(2, 55, HOUR)).toBe(1);
  });

  it('never leaves its limits', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1439 }), fc.integer({ min: 0, max: 59 }), (value, minute) => {
        for (const next of [tapDial(value, minute, DAY), turnDial(value, minute, DAY)]) {
          expect(Number.isInteger(next) && next >= 0 && next <= 1439).toBe(true);
        }
        expect(Math.abs(turnDial(value, minute, DAY) - value)).toBeLessThanOrEqual(30);
      }),
    );
  });
});
