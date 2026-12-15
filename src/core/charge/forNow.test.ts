import { describe, expect, it } from 'vitest';

import { forNowKind } from './forNow';

describe('forNowKind', () => {
  it('offers a minute of breathing in the evening when calm counts', () => {
    expect(forNowKind(22, 'high', null)).toBe('windDown');
    expect(forNowKind(2, null, ['sleep'])).toBeNull();
  });
  it('calls a low Charge a rest day', () => {
    expect(forNowKind(14, 'low', null)).toBe('rest');
    expect(forNowKind(23, 'low', ['sleep'])).toBe('rest');
  });
  it('offers focus on a charged morning when focus counts', () => {
    expect(forNowKind(8, 'high', null)).toBe('focus');
    expect(forNowKind(8, 'high', ['sleep', 'calm'])).toBeNull();
    expect(forNowKind(14, 'high', null)).toBeNull();
    expect(forNowKind(8, 'mid', null)).toBeNull();
  });
});
