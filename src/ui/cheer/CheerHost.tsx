import { lazy, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { nextCheer, type Cheer } from '@/core/cheer/cheer';
import { AreaStrings } from '@/i18n/AreaStrings';

import { onCheer, setCheering } from '../motion';

const CheerScreen = lazy(() => import('../chunk').then((m) => ({ default: m.CheerScreen })));

/**
 * Shows every celebration over whatever page is open; `celebrate()` in motion.ts asks for one.
 * The wrapper is always there, so screen readers announce what appears in it.
 */
export function CheerHost() {
  const [cheer, setCheer] = useState<Cheer | null>(null);
  // Starts anywhere, so each day opens with a different one.
  const [n, setN] = useState(() => Math.floor(Math.random() * 1000));
  useEffect(() => {
    onCheer((incoming) => {
      setCheer((showing) => nextCheer(showing, incoming));
      setN((v) => v + 1);
    });
    return () => onCheer(null);
  }, []);
  const open = cheer !== null;
  useEffect(() => setCheering(open), [open]);
  return (
    <View pointerEvents="box-none" accessibilityLiveRegion="polite" style={StyleSheet.absoluteFill}>
      {cheer ? (
        <AreaStrings>
          <CheerScreen key={n} cheer={cheer} n={n} onClose={() => setCheer(null)} />
        </AreaStrings>
      ) : null}
    </View>
  );
}
