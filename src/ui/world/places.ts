import type { Sky } from '../tokens';

/** How tall a page's scene is, under its header. */
export const SCENE_HEIGHT = 176;

/** Which sky each place has. Always loaded, since the header takes its colour before the drawing is in. */
export const placeSky = {
  money: 'dawn',
  reading: 'dusk',
  attention: 'day',
  body: 'day',
  plan: 'dawn',
  reflect: 'night',
  balance: 'rest',
  stretch: 'dawn',
  breathe: 'rest',
  energy: 'day',
  daylog: 'dusk',
  compass: 'night',
  people: 'dawn',
  review: 'dusk',
  pause: 'day',
  focus: 'night',
  health: 'day',
  profile: 'dusk',
  welcome: 'dawn',
  habit: 'day',
} as const satisfies Record<string, Sky>;

export type Place = keyof typeof placeSky;
