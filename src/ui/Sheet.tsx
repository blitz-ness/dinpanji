import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLocked } from '@/store/appLock';

import { useColors } from './theme';
import { maxContentWidth, radius, space } from './tokens';

/** A panel that comes up from the bottom. A tap outside closes it. `footer` stays in view while the rest scrolls. */
export function Sheet({ onClose, footer, children }: { onClose: () => void; footer: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const locked = useLocked();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!locked} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.page}>
        <Pressable
          accessible={false}
          tabIndex={-1}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, styles.shade]}
        />
        <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: space.xl + insets.bottom }]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <ScrollView contentContainerStyle={styles.words}>{children}</ScrollView>
          {footer}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'flex-end' },
  shade: { backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    maxHeight: '85%',
    alignSelf: 'center',
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    gap: space.lg,
  },
  grabber: { width: 36, height: 5, borderRadius: 3, alignSelf: 'center' },
  words: { gap: space.md, paddingTop: space.md },
});
