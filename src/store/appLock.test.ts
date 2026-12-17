import { sha256 } from '@noble/hashes/sha2.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const secrets = new Map<string, string>();
const local = new Map<string, string>();
const phone = { level: 3, success: true, asked: [] as unknown[] };

vi.mock('./secure', () => ({
  getSecret: async (key: string) => secrets.get(key) ?? null,
  setSecret: async (key: string, value: string | null) => void (value === null ? secrets.delete(key) : secrets.set(key, value)),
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
  return import('./appLock');
}

beforeEach(() => {
  secrets.clear();
  local.clear();
  Object.assign(phone, { level: 3, success: true, asked: [] });
  vi.useFakeTimers({ now: 1_000_000 });
  return () => vi.useRealTimers();
});

describe('app lock', () => {
  it('is open until a PIN is set, then locked from the next start', async () => {
    const first = await start();
    expect(first.lockState()).toEqual({ on: false, locked: false, biometric: false });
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
    expect(lock.lockState()).toEqual({ on: false, locked: false, biometric: false });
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
    expect(await lock.askPhoneLock('Check')).toBe('ok');
    phone.success = false;
    expect(await lock.askPhoneLock('Check')).toBe('no');
    phone.level = 0;
    expect(await lock.askPhoneLock('Check')).toBe('none');
    expect(phone.asked).toHaveLength(2);
  });
});
