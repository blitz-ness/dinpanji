/**
 * The release check only runs in the Android app, where updates are
 * installed by hand. The web app is always the newest version, so this
 * keeps the check's code out of the web bundle.
 */
import type { AvailableUpdate } from '@/core/update/update';

export function installed() {
  return { version: '', build: null };
}

export function isCheckOn(): boolean {
  return false;
}

export function setCheckOn(_on: boolean): void {}

export function lastCheckDay(): string | null {
  return null;
}

export function foundUpdate(): AvailableUpdate | null {
  return null;
}

export function dismissedKey(): string | null {
  return null;
}

export function dismiss(_key: string): void {}

export async function checkNow(_today: string): Promise<AvailableUpdate | null | undefined> {
  return undefined;
}
