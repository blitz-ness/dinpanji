import { getRandomValues } from 'expo-crypto';

/** Secure random bytes from the system (the browser's crypto on the web). */
export function randomBytes(length: number): Uint8Array {
  return getRandomValues(new Uint8Array(length));
}
