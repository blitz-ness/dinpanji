/** The person's picture on this device: what they chose, their own photo and the one from Google. See core/avatar. */
import { useSyncExternalStore } from 'react';

import { googlePhotoUrl, shownAvatar, type AvatarState, type ShownAvatar } from '@/core/avatar/avatar';
import { getLocal, removeLocal, setLocal } from '@/store/local';

import { deletePhoto, downloadPhoto, pickPhoto } from './photo';

const KEYS = { choice: 'avatarChoice', photo: 'avatarPhoto', google: 'avatarGoogle' } as const;
/** Set once Google has answered for this sign-in, so the app doesn't ask on every start. */
const ASKED = 'avatarGoogleAsked';
const NAME = 'personaName';
export const MAX_NAME = 40;
const USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';

let state: AvatarState | undefined;
let name: string | undefined;
const listeners = new Set<() => void>();

function snapshot(): AvatarState {
  state ??= { choice: getLocal(KEYS.choice), photo: getLocal(KEYS.photo), google: getLocal(KEYS.google) };
  return state;
}

const currentName = () => (name ??= getLocal(NAME) ?? '');

/** What the person is called on their card: typed, or the first name from Google, or ''. */
export function useName(): string {
  return useSyncExternalStore(subscribe, currentName, currentName);
}

export function setName(next: string): void {
  name = next.slice(0, MAX_NAME);
  if (name) setLocal(NAME, name);
  else removeLocal(NAME);
  for (const listener of listeners) listener();
}

/** False when this device refused to store it; nothing changes then. */
function set(key: keyof AvatarState, value: string | null): boolean {
  const old = snapshot()[key];
  if (value === null) removeLocal(KEYS[key]);
  else if (!setLocal(KEYS[key], value)) return false;
  if (key !== 'choice' && old && old !== value) deletePhoto(old);
  state = { ...snapshot(), [key]: value };
  for (const listener of listeners) listener();
  return true;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAvatar(): { state: AvatarState; shown: ShownAvatar } {
  const now = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { state: now, shown: shownAvatar(now) };
}

export function chooseAvatar(choice: string): void {
  set('choice', choice);
}

/** Picks a photo and shows it. Throws when the file isn't a picture the device can open or keep. */
export async function uploadPhoto(): Promise<void> {
  const ref = await pickPhoto();
  if (!ref) return;
  if (!set('photo', ref)) {
    deletePhoto(ref);
    throw new Error('The photo could not be kept');
  }
  set('choice', 'photo');
}

// Signing out while a photo is on its way must not bring it back.
let signIn = 0;

/** Fetches the account's picture once per sign-in. Failing is fine: the drawing stays and the next start tries again. */
export async function loadGooglePhoto(getToken: () => Promise<string>): Promise<void> {
  if (getLocal(ASKED)) return;
  const mine = signIn;
  try {
    const response = await fetch(USERINFO, { headers: { Authorization: `Bearer ${await getToken()}` } });
    if (!response.ok) return;
    const account = (await response.json()) as { picture?: unknown; given_name?: unknown };
    const url = googlePhotoUrl(account.picture);
    const ref = url ? await downloadPhoto(url) : null;
    if (mine !== signIn) {
      if (ref) deletePhoto(ref);
      return;
    }
    if (ref && !set('google', ref)) deletePhoto(ref);
    // A name the person typed stays.
    if (typeof account.given_name === 'string' && !currentName()) setName(account.given_name);
    setLocal(ASKED, '1');
  } catch {
    // Offline or signed out.
  }
}

/** On signing in or out: the last account's photo goes, and the next sign-in asks again. */
export function forgetGooglePhoto(): void {
  signIn += 1;
  removeLocal(ASKED);
  set('google', null);
}
