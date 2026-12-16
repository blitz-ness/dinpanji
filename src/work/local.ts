/** Which calendars and whether app minutes are read on this device; these follow the device, not the sync. */
import { getLocal, setLocal } from '@/store/local';

const CALENDARS = 'workCalendars';
const APPS = 'workAppsOn';

const listeners = new Set<() => void>();

/** Runs `listener` when a source is turned on or off here, so it is read at once. */
export function onSourcesChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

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
  listeners.forEach((run) => run());
}

export function appsOn(): boolean {
  return getLocal(APPS) === '1';
}

export function setAppsOn(on: boolean): void {
  setLocal(APPS, on ? '1' : '0');
  listeners.forEach((run) => run());
}
