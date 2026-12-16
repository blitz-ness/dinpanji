import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chevron } from '../components';
import { useColors } from '../theme';
import { minTouchTarget, space, type } from '../tokens';

/** One quiet line that opens what is under it, for what rarely needs a look. `detail` sums up what is inside. */
export function Fold({ label, detail, children }: { label: string; detail?: string; children: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={detail ? `${label}. ${detail}` : label}
        onPress={() => setOpen((v) => !v)}
        style={styles.row}
      >
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <Chevron color={colors.textMuted} size={18} />
        </View>
        <View style={styles.label}>
          <Text style={[type.label, { color: colors.textMuted }]}>{label}</Text>
          {detail ? <Text style={[type.bodyStrong, { color: colors.text }]}>{detail}</Text> : null}
        </View>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: minTouchTarget },
  label: { flexShrink: 1 },
});
