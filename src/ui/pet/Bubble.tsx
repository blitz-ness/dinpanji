import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { radius, space, type } from '../tokens';

/**
 * The pet's speech bubble: a line of words, an optional smaller line and whatever can be done
 * about it. The tail points at the pet, on the left or above; with the pet hidden there is none.
 */
export function Bubble({
  text,
  detail,
  tail,
  children,
}: {
  text: string;
  detail?: string;
  tail: 'left' | 'top' | 'none';
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.wrap}>
      {tail === 'none' ? null : (
        <View
          style={[styles.tail, tail === 'left' ? styles.left : styles.top, { backgroundColor: colors.surface }]}
          importantForAccessibility="no-hide-descendants"
        />
      )}
      <View style={[styles.bubble, { backgroundColor: colors.surface }]}>
        <Text accessibilityLiveRegion="polite" style={[type.bodyStrong, { color: colors.text }]}>
          {text}
        </Text>
        {detail ? <Text style={[type.caption, { color: colors.textMuted }]}>{detail}</Text> : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexShrink: 1 },
  bubble: { borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.md, gap: space.xs },
  tail: { position: 'absolute', width: 18, height: 18, borderRadius: 4, transform: [{ rotate: '45deg' }] },
  left: { left: -6, top: '50%', marginTop: -9 },
  top: { top: -6, left: '50%', marginLeft: -9 },
});
