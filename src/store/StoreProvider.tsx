import { createContext, useEffect, useState, type ReactNode } from 'react';
import type { MergeableStore } from 'tinybase';
import { createMergeableStore } from 'tinybase/mergeable-store';
import { Provider } from 'tinybase/ui-react';

import { deviceId } from './device';
import { setLiveStore } from './live';
import { startPersistence } from './persistence';

export const DeviceContext = createContext<string>('');

interface Props {
  children: ReactNode;
  /** Shown until saved data has loaded, so nothing is ever drawn from an empty store. */
  fallback?: ReactNode;
}

/** Creates the app's single store, loads it from disk, then renders the app. */
export function StoreProvider({ children, fallback = null }: Props) {
  const [device] = useState(deviceId);
  const [store] = useState<MergeableStore>(() => createMergeableStore(device));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    startPersistence(store)
      .catch((error: unknown) => {
        // Keep working in memory rather than leave the person on a blank screen.
        console.error('Could not load saved data', error);
        return undefined;
      })
      .then((destroy) => {
        if (cancelled) destroy?.();
        else {
          stop = destroy;
          setLiveStore(store);
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
      setLiveStore(null);
      stop?.();
    };
  }, [store]);

  if (!ready) return <>{fallback}</>;
  return (
    <Provider store={store}>
      <DeviceContext.Provider value={device}>{children}</DeviceContext.Provider>
    </Provider>
  );
}
