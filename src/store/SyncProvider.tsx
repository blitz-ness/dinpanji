import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import type { Keyring } from '@/sync/crypto';
import {
  clientIdFor,
  createDriveTransport,
  createSyncEngine,
  createTokenSource,
  DriveError,
  googleClientIds,
  SignInNeededError,
  startSyncLoop,
  type SyncEngine,
  type SyncLoop,
  type SyncStatus,
  type Tokens,
} from '@/sync';

import { useAppStore, useDeviceId } from './hooks';
import { getLocal, setLocal } from './local';
import { keyringCodec, unlockWith, withRecoveryKey } from './lazyCrypto';
import { getSecret, readSecret, setSecret } from './secure';

const TOKENS_KEY = 'googleTokens';
const KEYRING_KEY = 'syncKeyring';
const LAST_SYNC_KEY = 'lastSync';
const NO_OTHERS = { locked: 0, ownLocked: false, plain: 0 };
const REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';

export type SyncView =
  | { kind: 'unavailable' }
  | { kind: 'off' }
  | { kind: 'signInAgain'; email?: string }
  | {
      kind: 'on';
      email?: string;
      status?: SyncStatus;
      lastSync?: number;
      devices?: number;
      /** True when this device seals its files with a passphrase. */
      encrypted: boolean;
      /** How many device files this device can't open, because it lacks their passphrase. */
      locked: number;
      /** This device's own file in Drive is one of them, so it doesn't write until that opens. */
      ownLocked: boolean;
      /** How many other devices still write files anyone who can open the Drive can read. */
      plain: number;
      /** True when a recovery key was made for the passphrase in use. */
      recovery: boolean;
    };

/** `recoveryKey` is there only when a new one was made. It is shown once and kept nowhere. */
export type UnlockResult = { result: 'ok'; recoveryKey?: string } | { result: 'wrong' | 'same' | 'error' };

interface SyncContextValue {
  view: SyncView;
  clientId?: string;
  connect(tokens: Tokens): Promise<void>;
  disconnect(): Promise<void>;
  syncNow(): void;
  /** Checks the passphrase against files already sealed, then encrypts this device's file with it. Slow by design. */
  setPassphrase(passphrase: string): Promise<UnlockResult>;
  /** Goes straight from one passphrase to the next, so nothing is ever written unencrypted in between. */
  changePassphrase(passphrase: string): Promise<UnlockResult>;
  /** The same as setPassphrase, for someone who forgot the passphrase but kept the recovery key. */
  enterRecoveryKey(text: string): Promise<UnlockResult>;
  /** Makes a new recovery key for the passphrase in use; null when it couldn't be saved. */
  makeRecoveryKey(): Promise<string | null>;
  /** Writes plain files again. Keys stay, so files other devices still seal can be read. */
  stopEncrypting(): Promise<void>;
  /** Replaces this device's own encrypted file when nobody can open it any more. */
  startOver(): void;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function useSync(): SyncContextValue {
  const value = useContext(SyncContext);
  if (!value) throw new Error('useSync must be used inside SyncProvider');
  return value;
}

async function loadTokens(): Promise<Tokens | null> {
  const raw = await getSecret(TOKENS_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Tokens;
  } catch {
    return null;
  }
}

async function saveTokens(tokens: Tokens | null): Promise<void> {
  await setSecret(TOKENS_KEY, tokens ? JSON.stringify(tokens) : null);
}

async function loadKeyring(): Promise<Keyring | null> {
  // A failed read must not look like "encryption is off": the next round would write a plain file.
  const raw = await readSecret(KEYRING_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Keyring;
  } catch {
    return null;
  }
}

function needsSignIn(error: unknown): boolean {
  return error instanceof SignInNeededError || (error instanceof DriveError && error.needsSignIn);
}

/** The account's picture goes with the sign-in. Loaded on demand; see ui/chunk.ts. */
const forgetPhoto = () =>
  import('@/ui/chunk').then(
    (m) => m.forgetGooglePhoto(),
    () => undefined,
  );

/** Runs Google Drive sync while the app is open, once the person has connected their Drive. */
export function SyncProvider({ children }: { children: ReactNode }) {
  const store = useAppStore();
  const device = useDeviceId();
  const clientId = useMemo(() => clientIdFor(Platform.OS, googleClientIds()), []);
  const [tokens, setTokens] = useState<Tokens | null | undefined>(undefined);
  const [signInAgain, setSignInAgain] = useState(false);
  const [status, setStatus] = useState<SyncStatus | undefined>(undefined);
  const [lastSync, setLastSync] = useState<number | undefined>(() => Number(getLocal(LAST_SYNC_KEY)) || undefined);
  const [devices, setDevices] = useState<number | undefined>(undefined);
  const [others, setOthers] = useState(NO_OTHERS);
  const [keyring, setKeyring] = useState<Keyring | null | undefined>(undefined);
  const loop = useRef<SyncLoop | undefined>(undefined);
  const engineRef = useRef<SyncEngine | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void loadTokens().then((found) => !cancelled && setTokens(found));
    loadKeyring().then(
      (found) => !cancelled && setKeyring(found),
      (error: unknown) => !cancelled && setStatus({ state: 'error', error, failures: 1 }),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const connected = Boolean(tokens);
  useEffect(() => {
    if (!clientId || !connected || signInAgain || keyring === undefined) return;
    const getToken = createTokenSource({
      clientId,
      load: loadTokens,
      save: saveTokens,
    });
    // A new engine writes this device's file on its first round, so a keyring change re-seals (or unseals) it at once.
    const codec = keyring ? keyringCodec(keyring) : undefined;
    const engine = createSyncEngine({
      store,
      device,
      transport: createDriveTransport({ getToken }),
      codec,
    });
    engineRef.current = engine;
    void import('@/ui/chunk').then(
      (m) => m.loadGooglePhoto(getToken),
      () => undefined,
    );
    const running = startSyncLoop({
      engine,
      onStatus: (next) => {
        setStatus(next);
        if (next.state === 'idle' && next.lastSync) {
          setLastSync(next.lastSync);
          setLocal(LAST_SYNC_KEY, String(next.lastSync));
          if (next.result) {
            setDevices(next.result.devices);
            const { locked, ownLocked, plain } = next.result;
            setOthers({ locked, ownLocked, plain });
          }
        }
        if (next.state === 'error' && needsSignIn(next.error)) {
          running.stop();
          setSignInAgain(true);
        }
      },
      onLocalChange: (listener) => {
        const id = store.addDidFinishTransactionListener(listener);
        return () => {
          store.delListener(id);
        };
      },
    });
    loop.current = running;
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') running.syncNow();
    });
    return () => {
      appState.remove();
      running.stop();
      loop.current = undefined;
      engineRef.current = undefined;
    };
  }, [clientId, connected, signInAgain, keyring, store, device]);

  const connect = useCallback(async (next: Tokens) => {
    await saveTokens(next);
    await forgetPhoto();
    setSignInAgain(false);
    setTokens(next);
  }, []);

  const disconnect = useCallback(async () => {
    const current = await loadTokens();
    await saveTokens(null);
    void forgetPhoto();
    // Forget the passphrase's keys too; connecting again asks for it.
    await setSecret(KEYRING_KEY, null);
    setKeyring(null);
    setOthers(NO_OTHERS);
    setTokens(null);
    setSignInAgain(false);
    setStatus(undefined);
    const token = current?.refreshToken ?? current?.accessToken;
    if (token) {
      // Best effort: also remove the app's access from the Google account.
      fetch(REVOKE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token }).toString(),
      }).catch(() => undefined);
    }
  }, []);

  const syncNow = useCallback(() => loop.current?.syncNow(), []);

  const saveKeyring = useCallback(async (next: Keyring | null) => {
    await setSecret(KEYRING_KEY, next ? JSON.stringify(next) : null);
    setOthers(NO_OTHERS);
    setKeyring(next);
  }, []);

  const unlock = useCallback(
    async (kind: 'passphrase' | 'recoveryKey', text: string, change = false): Promise<UnlockResult> => {
      const engine = engineRef.current;
      if (!engine) return { result: 'error' };
      try {
        const found = await unlockWith(kind, text, await engine.sealedFiles(), keyring?.keys);
        if (found === 'wrong') return { result: 'wrong' };
        if (change && found.primary?.salt === keyring?.primary?.salt) return { result: 'same' };
        // Keep keys learned earlier, in case some old file still uses another salt.
        const next = { ...found, keys: { ...keyring?.keys, ...found.keys } };
        const made = next.recovery ? undefined : await withRecoveryKey(next);
        await saveKeyring(made?.keyring ?? next);
        return { result: 'ok', recoveryKey: made?.recoveryKey };
      } catch {
        return { result: 'error' };
      }
    },
    [keyring, saveKeyring],
  );
  const setPassphrase = useCallback((text: string) => unlock('passphrase', text), [unlock]);
  const changePassphrase = useCallback((text: string) => unlock('passphrase', text, true), [unlock]);
  const enterRecoveryKey = useCallback((text: string) => unlock('recoveryKey', text), [unlock]);

  const makeRecoveryKey = useCallback(async () => {
    if (!keyring?.primary) return null;
    try {
      const made = await withRecoveryKey(keyring);
      await saveKeyring(made.keyring);
      return made.recoveryKey;
    } catch {
      return null;
    }
  }, [keyring, saveKeyring]);

  const stopEncrypting = useCallback(async () => {
    if (keyring) await saveKeyring({ primary: null, keys: keyring.keys });
  }, [keyring, saveKeyring]);

  const startOver = useCallback(() => {
    engineRef.current?.startOver();
    loop.current?.syncNow();
  }, []);

  const view = useMemo<SyncView>(
    () =>
      !clientId
        ? { kind: 'unavailable' }
        : !tokens
          ? { kind: 'off' }
          : signInAgain
            ? { kind: 'signInAgain', email: tokens.email }
            : {
                kind: 'on',
                email: tokens.email,
                status,
                lastSync,
                devices,
                encrypted: Boolean(keyring?.primary),
                recovery: Boolean(keyring?.recovery),
                ...others,
              },
    [clientId, tokens, signInAgain, status, lastSync, devices, keyring, others],
  );

  const value = useMemo(
    () => ({
      view,
      clientId,
      connect,
      disconnect,
      syncNow,
      setPassphrase,
      changePassphrase,
      enterRecoveryKey,
      makeRecoveryKey,
      stopEncrypting,
      startOver,
    }),
    [
      view,
      clientId,
      connect,
      disconnect,
      syncNow,
      setPassphrase,
      changePassphrase,
      enterRecoveryKey,
      makeRecoveryKey,
      stopEncrypting,
      startOver,
    ],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}
