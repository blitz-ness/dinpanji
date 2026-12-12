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

export function setLocal(key: string, value: string): void {
  try {
    Storage.setItemSync(key, value);
  } catch {
    // A failed preference write is not worth crashing for.
  }
}
