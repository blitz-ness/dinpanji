/** Web version of local.ts: device-only settings in localStorage. */
export function getLocal(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function setLocal(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Private browsing can refuse storage; the app still works for the session.
  }
}
