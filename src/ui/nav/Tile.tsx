import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IconSquare } from '../components';
import { useColors } from '../theme';
import { radius, space, tints, type, type Tint } from '../tokens';
import { Icon, type IconName } from './Icon';

const WHITE = '#FFFFFF';

/**
 * One place: a coloured icon with its name under it on a white tile. `fill` colours the whole tile,
 * for the few things that start right away. A small dot means something there waits for you today.
 */
export function Tile({
  icon,
  label,
  onPress,
  tint,
  fill = false,
  dot = false,
  dotLabel,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tint: Tint;
  fill?: boolean;
  dot?: boolean;
  /** What the screen reader says when the dot shows. */
  dotLabel?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dot && dotLabel ? dotLabel : label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        fill ? styles.third : styles.half,
        { backgroundColor: fill ? tints[tint] : colors.surface, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={styles.top}>
        {fill ? (
          <Icon name={icon} color={WHITE} size={30} />
        ) : (
          <IconSquare tint={tint} size={36}>
            <Icon name={icon} color={WHITE} size={23} />
          </IconSquare>
        )}
        {dot ? <View style={[styles.dot, { backgroundColor: colors.heart }]} /> : null}
      </View>
      <Text style={[type.label, { color: fill ? WHITE : colors.text }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Tiles side by side, wrapping onto new rows. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 96,
    borderRadius: radius.xl,
    padding: space.md + 2,
    justifyContent: 'space-between',
    gap: space.md,
  },
  half: { flexBasis: '44%' },
  third: { flexBasis: '28%' },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
