import { describe, expect, it } from 'vitest';

import { greetingKey } from './greeting';

describe('greetingKey', () => {
  it('follows the hours of the day', () => {
    expect(greetingKey(4)).toBe('night');
    expect(greetingKey(5)).toBe('morning');
    expect(greetingKey(11)).toBe('morning');
    expect(greetingKey(12)).toBe('afternoon');
    expect(greetingKey(16)).toBe('afternoon');
    expect(greetingKey(17)).toBe('evening');
    expect(greetingKey(20)).toBe('evening');
    expect(greetingKey(21)).toBe('night');
    expect(greetingKey(0)).toBe('night');
  });
});
