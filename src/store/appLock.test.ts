import { sha256 } from '@noble/hashes/sha2.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const secrets = new Map<string, string>();
const movable = new Set<string>();
const keystore = { broken: false };
let uptime = 0;
const local = new Map<string, string>();
const listeners = new Set<(state: string) => void>();
const appState = (state: string) => listeners.forEach((tell) => tell(state));
const phone = { level: 3, success: true, asked: [] as unknown[] };

vi.mock('react-native', () => ({
  AppState: { addEventListener: (_kind: string, tell: (state: string) => void) => void listeners.add(tell) },
}));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => ({ uptime: () => uptime }) }));
vi.mock('./secure', () => ({
  getSecret: async (key: string) => secrets.get(key) ?? null,
  readSecret: async (key: string) => {
    if (keystore.broken) throw new Error('keystore');
    return secrets.get(key) ?? null;
  },
  setSecret: async (key: string, value: string | null, thisPhoneOnly = false) => {
    if (value === null) secrets.delete(key);
    else secrets.set(key, value);
    if (value !== null && !thisPhoneOnly) movable.add(key);
  },
}));
vi.mock('./local', () => ({
  getLocal: (key: string) => local.get(key) ?? null,
  setLocal: (key: string, value: string) => Boolean(local.set(key, value)),
  removeLocal: (key: string) => void local.delete(key),
}));
vi.mock('./random', () => ({ randomBytes: (n: number) => crypto.getRandomValues(new Uint8Array(n)) }));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (_kind: string, text: string) => sha256(new TextEncoder().encode(text)).join(),
}));
vi.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: async () => phone.level,
  authenticateAsync: async (options: unknown) => {
    phone.asked.push(options);
    return { success: phone.success };
  },
}));

/** A fresh start of the app, with whatever the phone has kept. */
async function start() {
  vi.resetModules();
  listeners.clear();
  return import('./appLock');
}

beforeEach(() => {
  secrets.clear();
  movable.clear();
  keystore.broken = false;
  uptime = 0;
  local.clear();
  Object.assign(phone, { level: 3, success: true, asked: [] });
  vi.useFakeTimers({ now: 1_000_000 });
  return () => vi.useRealTimers();
});

describe('app lock', () => {
  it('is open until a PIN is set, then locked from the next start', async () => {
    const first = await start();
    expect(first.lockState()).toEqual({ on: false, locked: false, biometric: false, covered: false });
    await first.setPin('123456');
    expect(first.lockState()).toMatchObject({ on: true, locked: false });
    const next = await start();
    expect(next.lockState()).toMatchObject({ on: true, locked: true });
    expect(await next.checkPin('123456')).toEqual({ result: 'ok' });
    next.unlockApp();
    expect(next.lockState().locked).toBe(false);
  });

  it('never keeps the PIN itself', async () => {
    const lock = await start();
    await lock.setPin('482913');
    expect([...secrets.values(), ...local.values()].join()).not.toContain('482913');
    await expect(lock.setPin('12')).rejects.toThrow();
  });

  it('makes wrong PINs wait, also after closing the app, and the right PIN waits too', async () => {
    const lock = await start();
    await lock.setPin('123456');
    for (let i = 0; i < 4; i += 1) expect(await lock.checkPin('000000')).toEqual({ result: 'wrong' });
    expect(await lock.checkPin('000000')).toEqual({ result: 'wait', ms: 30_000 });
    const again = await start();
    expect(await again.pinWait()).toBe(30_000);
    expect(await again.checkPin('123456')).toEqual({ result: 'wait', ms: 30_000 });
    vi.advanceTimersByTime(30_000);
    expect(await again.checkPin('123456')).toEqual({ result: 'ok' });
    expect(await again.checkPin('000000')).toEqual({ result: 'wrong' });
  });

  it('stays locked when the PIN was lost, and says so', async () => {
    await (await start()).setPin('123456');
    secrets.clear();
    const restored = await start();
    expect(restored.lockState().locked).toBe(true);
    expect(await restored.checkPin('123456')).toEqual({ result: 'missing' });
  });

  it('leaves nothing behind when turned off', async () => {
    const lock = await start();
    await lock.setPin('123456');
    lock.setBiometric(true);
    await lock.turnOffLock();
    expect(lock.lockState()).toEqual({ on: false, locked: false, biometric: false, covered: false });
    expect([secrets.size, local.size]).toEqual([0, 0]);
    lock.lockNow();
    expect(lock.lockState().locked).toBe(false);
  });

  it('only trusts strong sensors, and only without the phone PIN as a way round', async () => {
    const lock = await start();
    expect(await lock.canUseBiometric()).toBe(true);
    phone.level = 2;
    expect(await lock.canUseBiometric()).toBe(false);
    await lock.askBiometric('Open', 'Use PIN');
    expect(phone.asked[0]).toMatchObject({ disableDeviceFallback: true, biometricsSecurityLevel: 'strong' });
  });

  it('asks the phone lock only where there is one', async () => {
    const lock = await start();
    await lock.setPin('123456');
    expect(await lock.askPhoneLock('Check', false)).toBe('ok');
    phone.success = false;
    expect(await lock.askPhoneLock('Check', false)).toBe('no');
    phone.level = 0;
    expect(await lock.askPhoneLock('Check', false)).toBe('none');
    expect(phone.asked).toHaveLength(2);
  });

  it("doesn't trust a phone lock added while Sirel was locked", async () => {
    phone.level = 0;
    await (await start()).setPin('123456');
    const lock = await start();
    phone.level = 1;
    expect(await lock.askPhoneLock('Check', false)).toBe('none');
    expect(phone.asked).toHaveLength(0);
    // Whoever knows the PIN added it, so from now on it counts.
    lock.unlockApp();
    await vi.waitFor(async () => expect(await lock.askPhoneLock('Check', false)).toBe('ok'));
  });

  it('stops trusting the phone lock once it was taken off', async () => {
    const lock = await start();
    await lock.setPin('123456');
    phone.level = 0;
    expect(await lock.askPhoneLock('Check', false)).toBe('none');
    phone.level = 1;
    expect(await lock.askPhoneLock('Check', false)).toBe('none');
  });

  it('lets the phone lock stand in when the PIN was lost with everything else', async () => {
    await (await start()).setPin('123456');
    secrets.clear();
    expect(await (await start()).askPhoneLock('Check', true)).toBe('ok');
  });

  it('locks after a minute away even when the screen was closed and made again meanwhile', async () => {
    const lock = await start();
    await lock.setPin('123456');
    // Nothing on screen subscribes here: the time away may not depend on a mounted page.
    appState('background');
    expect(lock.lockState()).toMatchObject({ covered: true, locked: false });
    vi.advanceTimersByTime(59_000);
    appState('active');
    expect(lock.lockState()).toMatchObject({ covered: false, locked: false });
    appState('inactive');
    appState('background');
    vi.advanceTimersByTime(60_000);
    appState('active');
    expect(lock.lockState()).toMatchObject({ covered: false, locked: true });
  });

  it('forgets the fingerprint too once the phone lock was taken off', async () => {
    const lock = await start();
    await lock.setPin('123456');
    lock.setBiometric(true);
    phone.level = 0;
    const next = await start();
    expect(next.lockState().biometric).toBe(true);
    next.unlockApp();
    await vi.waitFor(() => expect(next.lockState().biometric).toBe(false));
    // Someone else's lock and finger added now must not open it.
    phone.level = 3;
    expect((await start()).lockState()).toMatchObject({ locked: true, biometric: false });
  });

  it('locks after a minute even when the clock was set back', async () => {
    const lock = await start();
    await lock.setPin('123456');
    appState('background');
    uptime = 4 * 60 * 60_000;
    vi.setSystemTime(Date.now() + 1000);
    appState('active');
    expect(lock.lockState().locked).toBe(true);
  });

  it("doesn't take a storage error for a lost PIN", async () => {
    const lock = await start();
    await lock.setPin('123456');
    keystore.broken = true;
    await expect(lock.checkPin('123456')).rejects.toThrow('keystore');
  });

  it('keeps its secrets out of backups that move to another phone', async () => {
    const lock = await start();
    await lock.setPin('123456');
    await lock.checkPin('000000');
    expect(secrets.size).toBe(3);
    expect([...movable]).toEqual([]);
  });
});
