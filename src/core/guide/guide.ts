/**
 * Showing a new person around: a short clip played by the pet (see clip.ts), and a tour that points
 * at the real buttons. What is in the tour and where a bubble goes is decided here; `src/ui/guide`
 * draws it.
 */
/** What the tour can point at: two buttons on Today, and the tabs. */
export type SpotId = 'main' | 'focus' | 'today' | 'trends' | 'garden' | 'pet';

/** Each step of the tour: the page it is on and what it points at there. The last one points at nothing. */
export const TOUR = [
  { key: 'main', path: '/', spot: 'main' },
  { key: 'focus', path: '/', spot: 'focus' },
  { key: 'trends', path: '/trends', spot: 'trends' },
  { key: 'life', path: '/garden', spot: 'garden' },
  { key: 'pet', path: '/pet', spot: 'pet' },
  { key: 'end', path: '/', spot: null },
] as const satisfies readonly { key: string; path: string; spot: SpotId | null }[];

/**
 * Where the tour is, going by the page that is open. `from` is the page this step began on, or its own
 * page once it has got there. Any other page was opened by a link or a notification, and ends the tour.
 */
export function tourPlace(from: string, here: string, to: string): 'going' | 'there' | 'left' {
  if (here === to) return 'there';
  return here === from ? 'going' : 'left';
}

/** Plays by itself once, on the first page, for someone who has nothing in the app yet. */
export function introDue(seen: boolean, habits: number, path: string): boolean {
  return !seen && habits === 0 && path === '/';
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The lit-up part of the screen around a button, or null when the button can't be seen. */
export function lightOn(spot: Box, screen: { width: number; height: number }, pad = 8): Box | null {
  const left = Math.max(0, spot.x - pad);
  const top = Math.max(0, spot.y - pad);
  const right = Math.min(screen.width, spot.x + spot.width + pad);
  const bottom = Math.min(screen.height, spot.y + spot.height + pad);
  if (spot.width <= 0 || spot.height <= 0 || right - left <= 2 * pad || bottom - top <= 2 * pad) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The bubble goes on the side with more room, so it never covers what it points at. */
export function bubbleSide(light: Box, height: number): 'above' | 'below' {
  return light.y > height - (light.y + light.height) ? 'above' : 'below';
}
