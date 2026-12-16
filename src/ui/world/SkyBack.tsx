import { useId } from 'react';
import { StyleSheet, View } from 'react-native';

import { Circle, Defs, LinearGradient, Path, Rect, Stop, Svg } from '../pet/svg';
import { skies, world, type Sky } from '../tokens';

/** Always the same stars, spread by two steps that never line up. */
const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 61.8) % 100,
  y: (i * 37.3) % 62,
  r: 0.8 + ((i * 7) % 5) * 0.28,
  o: 0.35 + ((i * 3) % 6) * 0.1,
}));

/** A whole sky behind whatever stands in front of it: stars and a moon at night, a sun by day. */
export function SkyBack({ sky, stars = sky !== 'day', orb = true }: { sky: Sky; stars?: boolean; orb?: boolean }) {
  const id = useId();
  const [top, middle, bottom] = skies[sky];
  const night = sky === 'night' || sky === 'rest';
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none" importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="0.5" stopColor={middle} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#${id})`} />
      </Svg>
      {stars
        ? STARS.map((s, i) => (
            <View
              key={i}
              style={[styles.star, { left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, height: s.r * 2, borderRadius: s.r, opacity: s.o }]}
            />
          ))
        : null}
      {orb ? (
        <View style={styles.orb}>
          <Svg width={56} height={56} viewBox="0 0 56 56">
            {night ? (
              <Path d="M34 6a22 22 0 1 0 16 33A24 24 0 0 1 34 6z" fill={world.moon} />
            ) : (
              <>
                <Circle cx={28} cy={28} r={26} fill={world.moon} opacity={0.3} />
                <Circle cx={28} cy={28} r={18} fill={world.moon} />
              </>
            )}
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  star: { position: 'absolute', backgroundColor: '#FFFFFF' },
  orb: { position: 'absolute', right: '7%', top: '19%' },
});
