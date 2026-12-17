import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLocked } from '@/store/appLock';

import { Button } from './components';
import { useColors } from './theme';
import { maxContentWidth, radius, space, type } from './tokens';

/** The sheet behind an ⓘ: a title, the explanation and one way out. A tap outside closes it too. `art` is a picture above the title. */
export default function InfoSheet({ title, text, onClose, art }: { title: string; text: string; onClose: () => void; art?: ReactNode }) {
  const { t } = useTranslation();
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
          <ScrollView contentContainerStyle={styles.words}>
            {art ? (
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.art}>
                {art}
              </View>
            ) : null}
            <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
              {title}
            </Text>
            <Text style={[type.body, { color: colors.text }]}>{text}</Text>
          </ScrollView>
          <Button kind="primary" label={t('common.ok')} onPress={onClose} />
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
  art: { alignItems: 'center' },
  words: { gap: space.md, paddingTop: space.md },
});
