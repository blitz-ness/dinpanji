/**
 * Design tokens. See DESIGN.md for the visual direction.
 * Every screen takes colours, spacing and type from here, never hard-coded values.
 */
export const palette = {
  light: {
    background: '#FFF8EC',
    surface: '#FFFFFF',
    surfaceMuted: '#F6EBD8',
    text: '#2A2118',
    textMuted: '#6A5D4E',
    /** Decorative lines only. Anything tappable uses `control`. */
    border: '#EADCC4',
    control: '#9A8A72',
    accent: '#23704C',
    accentText: '#FFFFFF',
    /** The darker bottom edge that makes an accent button look like a key. */
    accentEdge: '#17543A',
    accentSoft: '#DCF1E3',
    key: '#E3D3B8',
    /** Graphics only, never text on a light background. */
    warm: '#F2A93B',
    warmSoft: '#FDEBC8',
    warmText: '#8A5A00',
    danger: '#B3261E',
    sky1: '#BFE6F2',
    sky2: '#FFF1D0',
    hill1: '#B7DD9A',
    hill2: '#8CC873',
  },
  dark: {
    background: '#17140F',
    surface: '#231F18',
    surfaceMuted: '#2F2A21',
    text: '#F6EFE4',
    textMuted: '#B8AC9B',
    border: '#3A332A',
    control: '#7D7262',
    accent: '#6FCF9B',
    accentText: '#0C2217',
    accentEdge: '#3E9469',
    accentSoft: '#1E3A2B',
    key: '#14110C',
    warm: '#F4C06A',
    warmSoft: '#3A2E18',
    warmText: '#F4C06A',
    danger: '#F2B8B5',
    sky1: '#1C2542',
    sky2: '#3A3358',
    hill1: '#2F5A40',
    hill2: '#234834',
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type Colors = (typeof palette)[ColorScheme];

/** 4-point spacing scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 10, md: 16, lg: 20, xl: 24, xxl: 28, full: 999 } as const;

/** System font only. No letter spacing or capitals transforms: both break Bangla conjuncts. */
export const type = {
  display: { fontSize: 34, lineHeight: 42, fontWeight: '800' },
  clock: { fontSize: 56, lineHeight: 64, fontWeight: '800', fontVariant: ['tabular-nums'] },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '800' },
  heading: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

/**
 * Soft shadows for cards that sit on the page (`raised`) and for the floating tab bar (`float`).
 * Dark mode uses a hairline border instead, since shadows vanish on a dark page.
 */
export function elevation(level: 'raised' | 'float', dark: boolean, border: string) {
  if (dark) return { borderWidth: 1, borderColor: border };
  return {
    boxShadow: level === 'raised' ? '0 6px 16px rgba(74,52,20,0.10), 0 1px 2px rgba(74,52,20,0.08)' : '0 10px 28px rgba(60,40,10,0.18)',
  };
}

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
