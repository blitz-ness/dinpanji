/**
 * Design tokens. See DESIGN.md for the visual direction.
 * Every screen takes colours, spacing and type from here, never hard-coded values.
 */
export const palette = {
  light: {
    background: '#F2F4F9',
    surface: '#FFFFFF',
    surfaceMuted: '#EEF0F6',
    text: '#141B2D',
    textMuted: '#5D667B',
    /** Decorative lines only. Anything tappable uses `control`. */
    border: '#E1E5EF',
    control: '#7A8296',
    /** Lilac: buttons, links and the Charge ring. */
    accent: '#5B4BE0',
    accentText: '#FFFFFF',
    /** The darker bottom edge that makes an accent button look like a key. */
    accentEdge: '#4536B8',
    /** Soft lilac: the second button on a page, round keys and picked chips. */
    accentSoft: '#E9E6FF',
    accentSoftEdge: '#CFC9FA',
    /** Teal: a habit that is done, and the habits ring. */
    done: '#0E9F89',
    doneEdge: '#0B7A69',
    doneSoft: '#D6F2EC',
    onDone: '#FFFFFF',
    /** Lilac for the Charge ring and dots; graphics only. */
    charge: '#7565F2',
    /** Graphics only, never text on a light background. The Now marker and celebrations. */
    warm: '#E9971F',
    warmSoft: '#FDEFD6',
    warmText: '#8A5600',
    /** Pulse and heart graphics. */
    heart: '#F08A6E',
    danger: '#B3261E',
    sky1: '#CFE1FF',
    sky2: '#FFEBD3',
    skyMid: '#E8EEFF',
    hill1: '#BDE7DE',
    hill2: '#8FD3C5',
  },
  dark: {
    background: '#10141F',
    surface: '#1A2030',
    surfaceMuted: '#242B3D',
    text: '#EEF1F8',
    textMuted: '#A9B1C4',
    border: '#2C3447',
    control: '#6E7891',
    accent: '#A99EFF',
    accentText: '#15123A',
    accentEdge: '#7A6CE0',
    accentSoft: '#2A2552',
    accentSoftEdge: '#1C1840',
    done: '#3CCDB4',
    doneEdge: '#259C88',
    doneSoft: '#173A35',
    onDone: '#0C2A24',
    charge: '#A99EFF',
    warm: '#F2B45A',
    warmSoft: '#3A2C17',
    warmText: '#F2B45A',
    heart: '#F4A48C',
    danger: '#F2B8B5',
    sky1: '#1B2448',
    sky2: '#3A2F5C',
    skyMid: '#262A52',
    hill1: '#1F4A44',
    hill2: '#173A35',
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
  section: { fontSize: 18, lineHeight: 26, fontWeight: '800' },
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
    boxShadow:
      level === 'raised'
        ? '0 1px 2px rgba(27,32,64,0.05), 0 6px 18px rgba(27,32,64,0.06)'
        : '0 2px 6px rgba(27,32,64,0.08), 0 12px 32px rgba(27,32,64,0.16)',
  };
}

/** Pages stop growing here, so lines stay short and buttons stay in reach on tablets and desktops. */
export const maxContentWidth = 640;

/** Minimum touch target, in points (WCAG 2.2 target size). */
export const minTouchTarget = 44;

/**
 * The pet's colour variants. The same in light and dark mode, so the pet keeps
 * its look; outlines use `ink` for contrast on both backgrounds.
 */
export const petPalette = {
  moss: { body: '#7FC866', shade: '#559A45', belly: '#E9F8D9', leaf: '#3C8A4E' },
  sky: { body: '#74B9F2', shade: '#4788C9', belly: '#E2F2FF', leaf: '#2F78B8' },
  sun: { body: '#FFCB52', shade: '#DE9C22', belly: '#FFF5D2', leaf: '#4C9A5B' },
  plum: { body: '#B891EC', shade: '#8C63C6', belly: '#F3E9FF', leaf: '#4C9A5B' },
  ink: '#2B2620',
  white: '#FFFFFF',
  mouth: '#7A2E35',
  cheek: '#F58F86',
  soil: '#8A6A4F',
  shell: '#F8F0DE',
  shellShade: '#E0D2B4',
  gold: '#F0B429',
  glow: '#FFE9A8',
} as const;

/** Colours of the drawn habit icons (ui/icons). The same in light and dark mode, like the pet's. */
export const emblemPalette = {
  green: '#7FC866',
  greenDark: '#3C8A4E',
  yellow: '#FFCB52',
  orange: '#F79A3E',
  red: '#EE6460',
  pink: '#F9A3AE',
  purple: '#8F7FF2',
  purpleDark: '#5B4BE0',
  blue: '#74B9F2',
  blueDark: '#4788C9',
  brown: '#A06F49',
  cream: '#FFEFD0',
  paper: '#E4E8FB',
  grey: '#AEB4CC',
  ink: '#5F5888',
  white: '#FFFFFF',
} as const;
