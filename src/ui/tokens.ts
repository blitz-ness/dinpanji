/**
 * Design tokens. See DESIGN.md for the visual direction.
 * Every screen takes colours, spacing and type from here, never hard-coded values.
 */
export const palette = {
  light: {
    background: '#FBF8F3',
    surface: '#FFFFFF',
    surfaceMuted: '#F2EDE4',
    text: '#1F1B16',
    textMuted: '#6B6258',
    border: '#E4DDD2',
    accent: '#2F7D5B',
    accentText: '#FFFFFF',
    warm: '#E8A33D',
    danger: '#B3261E',
  },
  dark: {
    background: '#14120F',
    surface: '#1E1B17',
    surfaceMuted: '#2A2620',
    text: '#F3EEE7',
    textMuted: '#A99F93',
    border: '#3A342C',
    accent: '#5BC08F',
    accentText: '#0E1F17',
    warm: '#F0B458',
    danger: '#F2B8B5',
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type Colors = (typeof palette)[ColorScheme];

/** 4-point spacing scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 14, lg: 22, full: 999 } as const;

export const type = {
  title: { fontSize: 28, lineHeight: 36, fontWeight: '700' },
  heading: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

/** Minimum touch target, in points (WCAG 2.2 target size). */
export const minTouchTarget = 44;

/**
 * The pet's colour variants. The same in light and dark mode, so the pet keeps
 * its look; outlines use `ink` for contrast on both backgrounds.
 */
export const petPalette = {
  moss: { body: '#8DBF6A', shade: '#6E9E50', belly: '#EAF4DA', leaf: '#4E8A3A' },
  sky: { body: '#86BDE8', shade: '#5F98C8', belly: '#E5F2FC', leaf: '#3F7FB5' },
  sun: { body: '#F2C254', shade: '#D6A233', belly: '#FFF4D4', leaf: '#5E9E45' },
  plum: { body: '#B994DC', shade: '#946EBD', belly: '#F3E9FB', leaf: '#5E9E45' },
  ink: '#2B2620',
  cheek: '#F29A8E',
  soil: '#8A6A4F',
  shell: '#F6EEDC',
  gold: '#F0B429',
  glow: '#FFE9A8',
} as const;
