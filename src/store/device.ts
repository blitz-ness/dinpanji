import { getUniqueId } from 'tinybase/common';

import { getLocal, setLocal } from './local';

const DEVICE_KEY = 'deviceId';

/**
 * A random id for this install, kept on the device only. Every check-in row
 * carries it, so each device writes its own rows and never overwrites another's.
 */
export function deviceId(): string {
  const existing = getLocal(DEVICE_KEY);
  if (existing) return existing;
  const id = getUniqueId(16);
  setLocal(DEVICE_KEY, id);
  return id;
}
