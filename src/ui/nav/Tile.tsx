import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { radius, space, type } from '../tokens';
import { Icon, type IconName } from './Icon';

export type Tint = 'green' | 'warm' | 'sky';

/**
 * One place in a grid of tiles: a drawn icon on a soft blob and one word under it.
 * A small dot on the blob means something there is waiting for you today.
 */
export function Tile({
  icon,
  label,
  onPress,
  tint = 'green',
  dot = false,
  dotLabel,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tint?: Tint;
  dot?: boolean;
  /** What the screen reader says when the dot shows. */
  dotLabel?: string;
}) {
  const colors = useColors();
  const tints = {
    green: { bg: colors.accentSoft, fg: colors.accent },
    warm: { bg: colors.warmSoft, fg: colors.warmText },
    sky: { bg: colors.sky1, fg: colors.text },
  };
  const look = tints[tint];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dot && dotLabel ? dotLabel : label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={[styles.blob, { backgroundColor: look.bg }]}>
        <Icon name={icon} color={look.fg} size={28} />
        {dot ? <View style={[styles.dot, { backgroundColor: colors.warm, borderColor: colors.surface }]} /> : null}
      </View>
      <Text style={[type.label, styles.word, { color: colors.text }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Tiles in rows of three on a phone, more on a wider screen. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  tile: { width: '33.33%', minWidth: 92, maxWidth: 140, alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs },
  blob: { width: 60, height: 60, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  word: { textAlign: 'center' },
  dot: { position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
});
