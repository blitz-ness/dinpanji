import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chevron } from '../components';
import { useColors } from '../theme';
import { minTouchTarget, space, type } from '../tokens';

/** One quiet line that opens what is under it, for lists that rarely need a look. */
export function Fold({ label, children }: { label: string; children: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={label}
        onPress={() => setOpen((v) => !v)}
        style={styles.row}
      >
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <Chevron color={colors.textMuted} size={18} />
        </View>
        <Text style={[type.label, styles.label, { color: colors.textMuted }]}>{label}</Text>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: minTouchTarget },
  label: { flexShrink: 1 },
});
