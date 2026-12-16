import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { CheerShower } from '@/core/cheer/cheer';

import { Path, Svg } from '../pet/svg';

const SHAPES: Record<CheerShower, string[]> = {
  confetti: ['M5 2h8v20H5z', 'M3 7h18v9H3z', 'M12 3l9 17H3z'],
  leaves: ['M4 20C4 10 10 4 20 4c0 10-6 16-16 16z'],
  stars: [
    'M12 2l2.9 6.6 7.100.7-5.400 4.700 1.600 7-6.200-3.700L5.800 21l1.600-7L2 9.300l7.100-.7z',
    'M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11 7-1 10-4 11-11z',
  ],
  bubbles: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z'],
  hearts: ['M12 21s-9-5.500-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.500-9 12-9 12z'],
};
/** Bubbles and hearts float up; the rest falls. */
const UP: readonly CheerShower[] = ['bubbles', 'hearts'];
const COLORS = ['#FFFFFF', '#FFE27A', '#FFFFFF', '#B8F0C8', '#FFD0DC', '#BFE0FF'];

const PIECES = Array.from({ length: 26 }, (_, i) => ({
  // Spread by the golden ratio, so they never line up in rows.
  left: `${Math.round(((i * 0.618) % 1) * 96)}%` as const,
  delay: (i * 137) % 700,
  size: 14 + ((i * 7) % 18),
  color: COLORS[i % COLORS.length]!,
  spin: `${(i % 2 === 0 ? 1 : -1) * (200 + ((i * 53) % 300))}deg`,
  drift: ((i * 41) % 90) - 45,
}));

/** Small shapes that fill the screen once and fade. */
export function Shower({ kind }: { kind: CheerShower }) {
  const { height } = useWindowDimensions();
  const [move] = useState(() => PIECES.map(() => new Animated.Value(0)));
  const up = UP.includes(kind);
  useEffect(() => {
    const all = Animated.parallel(
      move.map((value, i) =>
        Animated.timing(value, {
          toValue: 1,
          delay: PIECES[i]!.delay,
          duration: 1700,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    );
    all.start();
    return () => all.stop();
  }, [move]);
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.clip]}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {PIECES.map((piece, i) => {
        const at = <T extends number | string>(from: T, to: T) =>
          move[i]!.interpolate({ inputRange: [0, 1], outputRange: [from, to] as string[] });
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              {
                left: piece.left,
                opacity: move[i]!.interpolate({ inputRange: [0, 0.05, 0.75, 1], outputRange: [0, 0.95, 0.95, 0] }),
                transform: [
                  { translateY: up ? at(height, -40) : at(-40, height) },
                  { translateX: at(0, piece.drift) },
                  { rotate: kind === 'hearts' ? `${piece.drift / 2}deg` : at('0deg', piece.spin) },
                ],
              },
            ]}
          >
            <Svg width={piece.size} height={piece.size} viewBox="0 0 24 24">
              <Path d={SHAPES[kind][i % SHAPES[kind].length]!} fill={piece.color} fillOpacity={kind === 'bubbles' ? 0.45 : 1} />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  piece: { position: 'absolute', top: 0 },
});
