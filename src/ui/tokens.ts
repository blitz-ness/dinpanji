/**
 * Design tokens. See DESIGN.md for the visual direction.
 * Every screen takes colours, spacing and type from here, never hard-coded values.
 */
export const palette = {
  light: {
    /** The grey page that white groups sit on, as in iOS Settings and Health. */
    background: '#F2F2F7',
    surface: '#FFFFFF',
    /** Fills: fields, segmented tracks, round keys on a card. */
    surfaceMuted: '#EDEDF2',
    text: '#111114',
    textMuted: '#636368',
    /** Hairlines only. Anything tappable uses `control`. */
    border: '#D8D8DD',
    control: '#85858B',
    /** Indigo: buttons, links and picked options. */
    accent: '#5351D0',
    accentText: '#FFFFFF',
    accentSoft: '#ECEBFB',
    /** Green: a habit that is done, switches that are on, and the habits ring. */
    done: '#23913F',
    doneSoft: '#DDF3E2',
    onDone: '#FFFFFF',
    /** The Charge ring and dots; graphics only. */
    charge: '#7370EA',
    /** Graphics only, never text on a light background. */
    warm: '#FF9500',
    warmSoft: '#FFF0DB',
    warmText: '#8F4E00',
    /** Pulse and heart graphics. */
    heart: '#FF2D55',
    danger: '#C9000F',
  },
  dark: {
    background: '#000000',
    surface: '#1C1C1E',
    surfaceMuted: '#2C2C2E',
    text: '#FFFFFF',
    textMuted: '#A5A5AC',
    border: '#38383A',
    control: '#7C7C82',
    accent: '#A3A1FF',
    accentText: '#0E0D33',
    accentSoft: '#26254A',
    done: '#30D158',
    doneSoft: '#12321B',
    onDone: '#00210A',
    charge: '#8F8DFF',
    warm: '#FF9F0A',
    warmSoft: '#3A2807',
    warmText: '#FFB340',
    heart: '#FF375F',
    danger: '#FF8A80',
  },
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

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, xxl: 30, full: 999 } as const;

/** System font only. No letter spacing or capitals transforms: both break Bangla conjuncts. */
export const type = {
  display: { fontSize: 34, lineHeight: 42, fontWeight: '700' },
  clock: { fontSize: 60, lineHeight: 70, fontWeight: '600', fontVariant: ['tabular-nums'] },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '700' },
  heading: { fontSize: 20, lineHeight: 27, fontWeight: '600' },
  section: { fontSize: 21, lineHeight: 28, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

/** The soft shadow under the floating tab bar, the one thing that hovers. Groups lie flat on the page. */
export const floatShadow = '0 2px 8px rgba(0,0,0,0.06), 0 10px 32px rgba(0,0,0,0.14)';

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
