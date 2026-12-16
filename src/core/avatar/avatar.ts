/**
 * Which picture stands for the person: their own photo, the one from their Google account, or a
 * drawing. The choice and the photos stay on this device; nothing here syncs.
 */

/** Drawings to pick from, each with one in ui/icons. The first is the default. */
export const AVATARS = ['🌱', '🐱', '🐶', '🐸', '🌸', '🌳', '⭐', '🌙', '🎨', '🎸', '📚', '🎧', '☕', '🧩'] as const;

export interface AvatarState {
  /** 'photo', 'google', a drawing, or null when nothing was chosen yet. */
  choice: string | null;
  /** Where this device keeps each photo, or null without one. */
  photo: string | null;
  google: string | null;
}

export type ShownAvatar = { kind: 'image'; ref: string } | { kind: 'drawing'; emoji: string };

/** Without a choice, the Google photo is the default, then the first drawing. A choice whose photo is gone falls back the same way. */
export function shownAvatar({ choice, photo, google }: AvatarState): ShownAvatar {
  if (choice === 'photo' && photo) return { kind: 'image', ref: photo };
  const drawing = AVATARS.find((a) => a === choice);
  if (drawing) return { kind: 'drawing', emoji: drawing };
  return google ? { kind: 'image', ref: google } : { kind: 'drawing', emoji: AVATARS[0] };
}

/** The account picture's address at 256 pixels, or null when it isn't one of Google's own. */
export function googlePhotoUrl(picture: unknown): string | null {
  if (typeof picture !== 'string' || !/^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(picture)) return null;
  return picture.replace(/=s\d+-c$/, '=s256-c');
}
