import { useEffect, useState, type ReactNode } from 'react';

import { isLanguageReady, languageReady } from './index';

interface Props {
  children: ReactNode;
  /** Shown while the starting language loads, so no screen flashes in the wrong language. */
  fallback?: ReactNode;
}

/** Waits for the starting language's strings. On phones they are always ready. */
export function LanguageGate({ children, fallback = null }: Props) {
  const [ready, setReady] = useState(isLanguageReady);

  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    void languageReady.then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  return <>{ready ? children : fallback}</>;
}
