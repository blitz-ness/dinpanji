import { requireOptionalNativeModule } from 'expo';
import { useEffect, type ReactNode } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { useAppLock } from '@/store/appLock';

import { useColors } from '../theme';
import { LockScreen } from './LockScreen';

/** Android takes its app switcher picture before the cover below is drawn, so it is told not to. See modules/app-cover. */
const nativeCover = requireOptionalNativeModule<{ cover(on: boolean): Promise<void> }>('SirelAppCover');

/**
 * Keeps the app behind its lock. The pages stay mounted but hidden, so nothing half-typed is lost.
 * Windows of their own (the ⓘ sheet, the big celebration) sit above everything here and hide
 * themselves with useLocked().
 */
export function LockGate({ children }: { children: ReactNode }) {
  const colors = useColors();
  const { on, locked, covered } = useAppLock();
  useEffect(() => void nativeCover?.cover(on).catch(() => undefined), [on]);
  useEffect(() => {
    if (locked) Keyboard.dismiss();
  }, [locked]);

  return (
    <View style={styles.fill}>
      <View style={[styles.fill, locked && styles.hidden]}>{children}</View>
      {locked ? <LockScreen /> : null}
      {covered ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, hidden: { display: 'none' } });
