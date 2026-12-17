/** Google sign-in tokens on phones: kept in the system keychain or keystore, never synced. */
import * as SecureStore from 'expo-secure-store';

/** Throws when the storage can't be read, for callers that must not take that for "nothing saved". */
export const readSecret = (key: string): Promise<string | null> => SecureStore.getItemAsync(key);

export async function getSecret(key: string): Promise<string | null> {
  try {
    return await readSecret(key);
  } catch {
    return null;
  }
}

/** `thisPhoneOnly` keeps it out of iPhone backups that can be opened elsewhere. Android never backs these up. */
export async function setSecret(key: string, value: string | null, thisPhoneOnly = false): Promise<void> {
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, value, thisPhoneOnly ? { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY } : {});
}
