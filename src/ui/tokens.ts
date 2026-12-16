/**
 * Design tokens. See DESIGN.md for the visual direction.
 * Every screen takes colours, spacing and type from here, never hard-coded values.
 */
export const palette = {
  light: {
    /** A pale lilac page under the scenes, so white cards stand out. */
    background: '#EFECFB',
    surface: '#FFFFFF',
    /** Fills: fields, tracks, round keys on a card. */
    surfaceMuted: '#F1EEFB',
    text: '#1D1A35',
    textMuted: '#5B5675',
    /** Hairlines only. Anything tappable uses `control`. */
    border: '#DDD8F0',
    control: '#837DA3',
    /** Violet: links, picked options and second buttons. */
    accent: '#5A45D6',
    accentText: '#FFFFFF',
    accentSoft: '#E6E1FF',
    /** Sun yellow: the one main button on a page, a chunky key. */
    sun: '#FFD84D',
    sunEdge: '#D9A21B',
    onSun: '#33230A',
    /** Green: a habit that is done, and the habits ring. */
    done: '#1C8A50',
    doneSoft: '#D8F3E2',
    onDone: '#FFFFFF',
    /** The Charge ring and dots; graphics only. */
    charge: '#7B66F0',
    /** Graphics only, never text on a light background. */
    warm: '#F28C1B',
    warmSoft: '#FFEFD6',
    warmText: '#8A4B00',
    /** Pulse and heart graphics. */
    heart: '#F0437A',
    danger: '#C22034',
  },
  dark: {
    background: '#120E2B',
    surface: '#211B45',
    surfaceMuted: '#2E2759',
    text: '#F6F4FF',
    textMuted: '#B8B1DA',
    border: '#3B3369',
    control: '#8D86B8',
    accent: '#B7A8FF',
    accentText: '#1A1240',
    accentSoft: '#352B6B',
    sun: '#FFD84D',
    sunEdge: '#B98612',
    onSun: '#33230A',
    done: '#4FD68C',
    doneSoft: '#173F38',
    onDone: '#06281A',
    charge: '#A594FF',
    warm: '#FFB347',
    warmSoft: '#43311E',
    warmText: '#FFC46B',
    heart: '#FF6F9C',
    danger: '#FF9AA5',
  },
} as const;

/**
 * Skies behind the scenes, top to bottom. The same in light and dark mode. White words sit on the
 * upper half, so the first two colours stay deep enough for them (see tokens.test.ts).
 */
export const skies = {
  dawn: ['#5140A6', '#9A52A8', '#FFB59A'],
  day: ['#1B5CB8', '#2B73C6', '#9AD8FF'],
  dusk: ['#3D2A8C', '#8A3F9E', '#FF9D8A'],
  night: ['#17114A', '#3B2A86', '#8A5FD0'],
  rest: ['#3A2F7D', '#6450AC', '#C6B5F2'],
} as const;

export type Sky = keyof typeof skies;

/** The planet's ground, plants and what shines above it. */
export const world = {
  ground: '#5FD08A',
  patch: '#49B877',
  shade: '#2F7D55',
  water: '#6BD6F2',
  trunk: '#9A6440',
  bud: '#C9F59B',
  moon: '#FFE9B0',
  crowns: ['#4FC96B', '#FFB3CF', '#8BE0C9', '#FFCF5A', '#B9A2FF'],
  planets: ['#FF9D7A', '#7AD0FF', '#FFD76A', '#B79BFF', '#7DE3B4', '#FF9FC6'],
} as const;

/** Full colours for icon squares and celebrations. A white icon or large white text reads on each, in both modes. */
export const tints = {
  indigo: '#5351D0',
  blue: '#0070E0',
  teal: '#0B8494',
  green: '#23913F',
  orange: '#D96200',
  red: '#D92D20',
  pink: '#DB2460',
  purple: '#9A3FC9',
  grey: '#6E6E75',
} as const;

export type Tint = keyof typeof tints;

export type ColorScheme = keyof typeof palette;
export type Colors = (typeof palette)[ColorScheme];

/** 4-point spacing scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 12, md: 16, lg: 20, xl: 26, xxl: 34, full: 999 } as const;

/**
 * The system's own rounded letters where it has them, else its normal ones, so Bangla always
 * renders. No letter spacing or capitals transforms: both break Bangla conjuncts.
 */
const round =
  process.env.EXPO_OS === 'web'
    ? { fontFamily: 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }
    : process.env.EXPO_OS === 'ios'
      ? { fontFamily: 'ui-rounded' }
      : {};

export const type = {
  display: { ...round, fontSize: 34, lineHeight: 42, fontWeight: '800' },
  clock: { ...round, fontSize: 60, lineHeight: 70, fontWeight: '800', fontVariant: ['tabular-nums'] },
  title: { ...round, fontSize: 28, lineHeight: 36, fontWeight: '800' },
  heading: { ...round, fontSize: 20, lineHeight: 27, fontWeight: '700' },
  section: { ...round, fontSize: 21, lineHeight: 28, fontWeight: '800' },
  body: { ...round, fontSize: 17, lineHeight: 24, fontWeight: '500' },
  bodyStrong: { ...round, fontSize: 17, lineHeight: 24, fontWeight: '700' },
  label: { ...round, fontSize: 15, lineHeight: 21, fontWeight: '700' },
  caption: { ...round, fontSize: 14, lineHeight: 20, fontWeight: '500' },
} as const;

/** The soft shadow under the floating tab bar, the one thing that hovers. Groups lie flat on the page. */
export const floatShadow = '0 2px 8px rgba(29,26,53,0.10), 0 12px 32px rgba(29,26,53,0.22)';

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
