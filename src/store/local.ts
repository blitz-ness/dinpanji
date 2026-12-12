/**
 * Small settings that belong to this device only and never sync, such as the
 * device's own id and its language. Phones keep them in SQLite.
 */
import { Storage } from 'expo-sqlite/kv-store';

export function getLocal(key: string): string | null {
  try {
    return Storage.getItemSync(key);
  } catch {
    return null;
  }
}

export function setLocal(key: string, value: string): boolean {
  try {
    Storage.setItemSync(key, value);
    return true;
  } catch {
    // A failed preference write is not worth crashing for.
    return false;
  }
}

export function removeLocal(key: string): void {
  try {
    Storage.removeItemSync(key);
  } catch {
    // Nothing to do; the key stays.
  }
}
