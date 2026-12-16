import { lazy, memo, Suspense, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { space } from '../tokens';

const EmblemArt = lazy(() => import('./EmblemArt'));

/** A habit's icon: the app's own drawing for its emoji, or the emoji itself when there is none. Decorative; say the name beside it. */
export const Emblem = memo(function Emblem({ emoji, size }: { emoji: string; size: number }) {
  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      <Suspense fallback={null}>
        <EmblemArt emoji={emoji} size={size} />
      </Suspense>
    </View>
  );
});

/** A line of text that starts with an icon. */
export function EmblemText({
  emoji,
  style,
  lines,
  children,
}: {
  emoji: string;
  style: StyleProp<TextStyle>;
  lines?: number;
  children: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <Emblem emoji={emoji} size={24} />
      <Text style={[style, styles.text]} numberOfLines={lines}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  text: { flexShrink: 1 },
});
