import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '../nav/Icon';
import { radius, space, tints, type, type Tint } from '../tokens';

const WHITE = '#FFFFFF';

/**
 * One place in Life, drawn as a small planet with its name under it. `big` is for the few things
 * that start right away. A ring means something there waits for you today.
 */
export function Orb({
  icon,
  label,
  tint,
  onPress,
  big = false,
  waiting = false,
  waitingLabel,
}: {
  icon: IconName;
  label: string;
  tint: Tint;
  onPress: () => void;
  big?: boolean;
  waiting?: boolean;
  /** What the screen reader says when something waits there. */
  waitingLabel?: string;
}) {
  const size = big ? 84 : 68;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={waiting && waitingLabel ? waitingLabel : label}
      onPress={onPress}
      style={({ pressed }) => [styles.orb, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}
    >
      <View style={[styles.ball, { width: size, height: size, backgroundColor: tints[tint] }]}>
        <View style={styles.clip}>
          {/* The shaded side, and two patches of land. */}
          <View style={[styles.shade, { width: size * 1.1, height: size * 1.1, left: -size * 0.22, top: -size * 0.26 }]} />
          <View style={[styles.land, { width: size * 0.32, height: size * 0.2, left: size * 0.1, top: size * 0.14 }]} />
          <View style={[styles.land, { width: size * 0.22, height: size * 0.14, right: size * 0.1, bottom: size * 0.2 }]} />
        </View>
        <Icon name={icon} color={WHITE} size={size * 0.46} bold={false} />
      </View>
      {waiting ? <View style={[styles.ring, { width: size * 1.36, height: size * 0.4, top: size * 0.3 }]} /> : null}
      <Text style={[type.label, styles.name]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  orb: { width: '33.33%', minWidth: 92, maxWidth: 150, alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  ball: { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  clip: { ...StyleSheet.absoluteFill, borderRadius: radius.full, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.16)' },
  shade: { position: 'absolute', borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.16)' },
  land: { position: 'absolute', borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.16)' },
  ring: {
    position: 'absolute',
    borderRadius: radius.full,
    borderWidth: 4,
    borderColor: '#FFD84D',
    transform: [{ rotate: '-16deg' }],
  },
  name: { color: WHITE, textAlign: 'center' },
});
