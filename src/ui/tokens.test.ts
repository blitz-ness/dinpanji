import { describe, expect, it } from 'vitest';

import { palette, skies, tints } from './tokens';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe.each(['light', 'dark'] as const)('the %s palette', (mode) => {
  const c = palette[mode];
  it('keeps text readable (WCAG AA, 4.5:1)', () => {
    for (const bg of [c.background, c.surface, c.surfaceMuted]) {
      expect(contrast(c.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(c.accent, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accentText, c.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.onSun, c.sun)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.text, c.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.warmText, c.warmSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.text, c.doneSoft)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps controls and marks visible (3:1)', () => {
    for (const bg of [c.background, c.surface]) {
      expect(contrast(c.control, bg)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.done, bg)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.charge, bg)).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(c.onDone, c.done)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.warm, c.surface)).toBeGreaterThanOrEqual(2);
  });
});

it.each(Object.entries(tints))('reads white icons and large text on %s (3:1)', (_, tint) => {
  expect(contrast('#FFFFFF', tint)).toBeGreaterThanOrEqual(3);
});

it.each(Object.entries(skies))('reads white words on the upper half of the %s sky (4.5:1)', (_, [top, middle]) => {
  expect(contrast('#FFFFFF', top)).toBeGreaterThanOrEqual(4.5);
  expect(contrast('#FFFFFF', middle)).toBeGreaterThanOrEqual(4.5);
});
