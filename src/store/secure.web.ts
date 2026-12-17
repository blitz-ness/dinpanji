/**
 * Web version of secure.ts. Browsers have no keychain, so the short-lived
 * access token is kept in sessionStorage and is gone when the tab closes.
 */
export function getSecret(key: string): Promise<string | null> {
  try {
    return Promise.resolve(globalThis.sessionStorage?.getItem(key) ?? null);
  } catch {
    return Promise.resolve(null);
  }
}

export const readSecret = getSecret;

export function setSecret(key: string, value: string | null): Promise<void> {
  try {
    if (value === null) globalThis.sessionStorage?.removeItem(key);
    else globalThis.sessionStorage?.setItem(key, value);
  } catch {
    // Private browsing can refuse storage; sync then lasts for this page only.
  }
  return Promise.resolve();
}
