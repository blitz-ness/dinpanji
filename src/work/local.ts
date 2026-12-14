/** Which calendars and whether app minutes are read on this device; these follow the device, not the sync. */
import { getLocal, setLocal } from '@/store/local';

const CALENDARS = 'workCalendars';
const APPS = 'workAppsOn';

export function chosenCalendars(): string[] {
  try {
    const raw: unknown = JSON.parse(getLocal(CALENDARS) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function setChosenCalendars(ids: readonly string[]): void {
  setLocal(CALENDARS, JSON.stringify([...new Set(ids)]));
}

export function appsOn(): boolean {
  return getLocal(APPS) === '1';
}

export function setAppsOn(on: boolean): void {
  setLocal(APPS, on ? '1' : '0');
}
