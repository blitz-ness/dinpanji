import { useCallback, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { SpotId } from '@/core/guide/guide';

import { setSpot, type Seen } from './guide';

/** Wraps something the tour points at. */
export function Spot({ id, style, children }: { id: SpotId; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const mark = useCallback((view: Seen | null) => setSpot(id, view), [id]);
  return (
    <View ref={mark} collapsable={false} style={style}>
      {children}
    </View>
  );
}
