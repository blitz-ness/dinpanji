import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import {
  clientIdFor,
  createDriveTransport,
  createSyncEngine,
  createTokenSource,
  DriveError,
  googleClientIds,
  SignInNeededError,
  startSyncLoop,
  type SyncLoop,
  type SyncStatus,
  type Tokens,
} from '@/sync';

import { useAppStore, useDeviceId } from './hooks';
import { getLocal, setLocal } from './local';
import { getSecret, setSecret } from './secure';

const TOKENS_KEY = 'googleTokens';
const LAST_SYNC_KEY = 'lastSync';
const REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';

export type SyncView =
  | { kind: 'unavailable' }
  | { kind: 'off' }
  | { kind: 'signInAgain'; email?: string }
  | { kind: 'on'; email?: string; status?: SyncStatus; lastSync?: number; devices?: number };

interface SyncContextValue {
  view: SyncView;
  clientId?: string;
  connect(tokens: Tokens): Promise<void>;
  disconnect(): Promise<void>;
  syncNow(): void;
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

function needsSignIn(error: unknown): boolean {
  return error instanceof SignInNeededError || (error instanceof DriveError && error.needsSignIn);
}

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
  const loop = useRef<SyncLoop | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void loadTokens().then((loaded) => {
      if (!cancelled) setTokens(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const connected = Boolean(tokens);
  useEffect(() => {
    if (!clientId || !connected || signInAgain) return;
    const getToken = createTokenSource({ clientId, load: loadTokens, save: saveTokens });
    const engine = createSyncEngine({ store, device, transport: createDriveTransport({ getToken }) });
    const running = startSyncLoop({
      engine,
      onStatus: (next) => {
        setStatus(next);
        if (next.state === 'idle' && next.lastSync) {
          setLastSync(next.lastSync);
          setLocal(LAST_SYNC_KEY, String(next.lastSync));
          if (next.result) setDevices(next.result.devices);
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
    };
  }, [clientId, connected, signInAgain, store, device]);

  const connect = useCallback(async (next: Tokens) => {
    await saveTokens(next);
    setSignInAgain(false);
    setTokens(next);
  }, []);

  const disconnect = useCallback(async () => {
    const current = await loadTokens();
    await saveTokens(null);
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

  const view = useMemo<SyncView>(
    () =>
      !clientId
        ? { kind: 'unavailable' }
        : !tokens
          ? { kind: 'off' }
          : signInAgain
            ? { kind: 'signInAgain', email: tokens.email }
            : { kind: 'on', email: tokens.email, status, lastSync, devices },
    [clientId, tokens, signInAgain, status, lastSync, devices],
  );

  const value = useMemo(
    () => ({ view, clientId, connect, disconnect, syncNow }),
    [view, clientId, connect, disconnect, syncNow],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}
