/**
 * The app lock on phones. Whether it is on lives in this device's own settings; the PIN's hash and
 * the wrong tries live in the keychain or keystore. None of it ever syncs.
 */
import { requireOptionalNativeModule } from 'expo';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { isPin, NO_TRIES, parseTries, shouldLock, waitLeft, type Moment } from '@/core/lock/lock';
import { toBase64 } from '@/sync/base64';

import { getLocal, removeLocal, setLocal } from './local';
import { randomBytes } from './random';
import { getSecret, readSecret, setSecret } from './secure';

/** Android only. See modules/app-cover. */
export const nativeCover = requireOptionalNativeModule<{ cover(on: boolean): Promise<void>; uptime(): number }>('SirelAppCover');

const ON_KEY = 'appLock';
const BIOMETRIC_KEY = 'appLockBiometric';
const PIN_KEY = 'appLockPin';
const TRIES_KEY = 'appLockTries';
/** Kept while the phone had a screen lock the last time Sirel was opened by someone allowed to. */
const PHONE_KEY = 'appLockPhone';

interface LockState {
  on: boolean;
  locked: boolean;
  /** Fingerprint or face may open it too. */
  biometric: boolean;
  /** Hidden while the app isn't in front, so the app switcher has nothing to show. */
  covered: boolean;
}

const read = () => ({ on: getLocal(ON_KEY) === '1', biometric: getLocal(BIOMETRIC_KEY) === '1' });
let state: LockState = { ...read(), locked: read().on, covered: false };
const watchers = new Set<() => void>();

function change(next: Partial<LockState>): void {
  state = { ...state, ...next };
  watchers.forEach((tell) => tell());
}

export const lockState = (): LockState => state;

export function useAppLock(): LockState {
  return useSyncExternalStore((tell) => {
    watchers.add(tell);
    return () => watchers.delete(tell);
  }, lockState);
}

/** True while the lock screen or the app switcher's cover is up; anything in a window of its own has to hide. */
export function useLocked(): boolean {
  const { locked, covered } = useAppLock();
  return locked || covered;
}

export function lockNow(): void {
  if (state.on) change({ locked: true });
}

// The keystore is what protects this: six digits are quick to guess for anyone who could read the hash.
const hash = (pin: string, salt: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, `sirel-lock:${salt}:${pin}`);

// Watched here and not on a page: Android can close the screen and keep the app running, and a page
// made anew wouldn't know how long the app was away.
// shortcut: iOS has no module of its own here and performance.now() stops while the phone sleeps, so a clock set
// back can still fool it there. Add a native uptime for iOS if that ever matters.
const moment = (): Moment => ({ wall: Date.now(), steady: nativeCover?.uptime() ?? performance.now() });
let leftAt: Moment | null = null;
AppState.addEventListener('change', (next) => {
  if (next === 'active') {
    if (shouldLock(leftAt, moment())) lockNow();
    leftAt = null;
    change({ covered: false });
    return;
  }
  if (next === 'background') leftAt ??= moment();
  // Also when iOS is only about to leave: that is when it takes the app switcher's picture.
  change({ covered: state.on });
});

/** Whether the phone has a screen lock; null when it can't say. */
export async function phoneHasLock(): Promise<boolean | null> {
  const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => null);
  return level === null ? null : level !== LocalAuthentication.SecurityLevel.NONE;
}

/**
 * Remembers whether the phone's screen lock can be trusted to reset the PIN. Only called once the
 * app is open: anyone can add a screen lock to a phone without one, and must not get in that way.
 */
async function notePhoneLock(): Promise<void> {
  const has = await phoneHasLock();
  if (has) await setSecret(PHONE_KEY, '1', true).catch(() => undefined);
  else if (has === false) await distrustPhone();
}

/** The phone has no screen lock, so whoever adds one next may be someone else, and so may their finger. */
async function distrustPhone(): Promise<void> {
  if (state.biometric) setBiometric(false);
  await setSecret(PHONE_KEY, null).catch(() => undefined);
}

/** Turns the lock on, or changes its PIN. Throws when the phone can't keep the PIN. */
export async function setPin(pin: string): Promise<void> {
  if (!isPin(pin)) throw new Error('Not a PIN');
  const salt = toBase64(randomBytes(16));
  await setSecret(PIN_KEY, JSON.stringify({ salt, hash: await hash(pin, salt) }), true);
  await setSecret(TRIES_KEY, null);
  await notePhoneLock();
  if (!setLocal(ON_KEY, '1')) throw new Error('Could not save the setting');
  change({ on: true });
}

/** Turns the lock off and opens the app. */
export async function turnOffLock(): Promise<void> {
  removeLocal(ON_KEY);
  removeLocal(BIOMETRIC_KEY);
  change({ on: false, locked: false, biometric: false });
  await setSecret(PIN_KEY, null).catch(() => undefined);
  await setSecret(TRIES_KEY, null).catch(() => undefined);
  await setSecret(PHONE_KEY, null).catch(() => undefined);
}

/** `missing`: the lock is on but its PIN is gone, as after restoring a backup on a new phone. */
export type PinCheck = { result: 'ok' | 'wrong' | 'missing' } | { result: 'wait'; ms: number };

export async function pinWait(): Promise<number> {
  return waitLeft(parseTries(await getSecret(TRIES_KEY)), Date.now());
}

export async function checkPin(pin: string): Promise<PinCheck> {
  const raw = await readSecret(PIN_KEY);
  if (!raw) return { result: 'missing' };
  const tries = parseTries(await getSecret(TRIES_KEY));
  const ms = waitLeft(tries, Date.now());
  if (ms > 0) return { result: 'wait', ms };
  // Counted before comparing, so closing the app at the right moment doesn't win a free try.
  const failed = { fails: tries.fails + 1, last: Date.now() };
  await setSecret(TRIES_KEY, JSON.stringify(failed), true);
  const saved = JSON.parse(raw) as { salt: string; hash: string };
  if ((await hash(pin, saved.salt)) !== saved.hash) {
    const next = waitLeft(failed, Date.now());
    return next > 0 ? { result: 'wait', ms: next } : { result: 'wrong' };
  }
  await setSecret(TRIES_KEY, JSON.stringify(NO_TRIES), true);
  return { result: 'ok' };
}

export function unlockApp(): void {
  change({ locked: false });
  void notePhoneLock();
}

/** Only strong sensors count: a fingerprint or a 3D face scan, not a face a photo can fool. */
export async function canUseBiometric(): Promise<boolean> {
  const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => LocalAuthentication.SecurityLevel.NONE);
  return level === LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG;
}

export async function askBiometric(promptMessage: string, cancelLabel: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel,
    disableDeviceFallback: true,
    biometricsSecurityLevel: 'strong',
    // An empty label hides iOS's own "Enter password" button; our PIN is already on the screen.
    fallbackLabel: '',
  }).catch(() => ({ success: false }));
  return result.success;
}

export function setBiometric(on: boolean): void {
  if (on) setLocal(BIOMETRIC_KEY, '1');
  else removeLocal(BIOMETRIC_KEY);
  change({ biometric: on });
}

/**
 * The way back in after forgetting the PIN: the phone's own screen lock. `none` means there is no
 * screen lock to trust: the phone has none, or it was added while Sirel was locked. `pinGone` skips
 * that second check, as what was remembered is gone with the PIN. Android 9 and 10 refuse "strong" together with the phone's PIN, so
 * this one takes the default level.
 */
export async function askPhoneLock(promptMessage: string, pinGone: boolean): Promise<'ok' | 'no' | 'none'> {
  if ((await phoneHasLock()) === false) {
    await distrustPhone();
    return 'none';
  }
  if (!pinGone && !(await getSecret(PHONE_KEY))) return 'none';
  const result = await LocalAuthentication.authenticateAsync({ promptMessage }).catch(() => ({ success: false }));
  return result.success ? 'ok' : 'no';
}
