import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState, BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { askBiometric, askPhoneLock, turnOffLock, unlockApp, useAppLock } from '@/store/appLock';
import { usePet, usePetSettings } from '@/store/hooks';

import { Button, Card } from '../components';
import { Pet } from '../pet/Pet';
import { Path, Svg } from '../pet/svg';
import { useColors } from '../theme';
import { minTouchTarget, space } from '../tokens';
import { PinPad } from './PinPad';
import { usePinCheck } from './usePinCheck';

/** Covers the whole app until the PIN, or the phone's fingerprint or face, opens it. */
export function LockScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const pet = usePet();
  const { color } = usePetSettings();
  const { biometric } = useAppLock();

  const withBiometric = useCallback(async () => {
    if (await askBiometric(t('lock.open'), t('lock.usePin'))) unlockApp();
  }, [t]);

  // Asked once by itself, as soon as the app is in front; after that the key in the corner asks again.
  const asked = useRef(false);
  useEffect(() => {
    if (!biometric) return;
    const ask = (state: string | null | undefined) => {
      if (state !== 'active' || asked.current) return;
      asked.current = true;
      void withBiometric();
    };
    ask(AppState.currentState);
    const sub = AppState.addEventListener('change', ask);
    return () => sub.remove();
  }, [biometric, withBiometric]);

  // Back leaves the app instead of moving around in the pages behind.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, []);

  /** The phone's own lock turns this one off. `pinGone`: there is no PIN to fall back on, so a phone without a lock just opens. */
  const reset = async (pinGone: boolean) => {
    const answer = await askPhoneLock(t('lock.phoneLock'), pinGone);
    if (answer === 'ok' || (answer === 'none' && pinGone)) {
      await turnOffLock();
      Alert.alert(t('lock.offTitle'), t('lock.offBody'));
    } else if (answer === 'none') Alert.alert(t('lock.forgot'), t('lock.noPhoneLock'));
  };
  const pin = usePinCheck(unlockApp, () => void reset(true));
  const forgot = () =>
    Alert.alert(t('lock.forgot'), t('lock.forgotBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('lock.phoneLock'), onPress: () => void reset(false) },
    ]);

  return (
    <SafeAreaView accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
      {/* A page behind may have asked for white status icons over its sky. */}
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.page}>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Pet stage={pet.stage} mood={pet.mood} color={color} traits={[]} size={112} />
        </View>
        <Card style={styles.card}>
          <PinPad
            title={t('lock.enter')}
            note={pin.note}
            error={pin.error}
            disabled={pin.disabled}
            onFull={(digits) => void pin.check(digits)}
            corner={
              biometric ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('lock.biometric')}
                  onPress={() => void withBiometric()}
                  style={styles.corner}
                >
                  <Svg width={34} height={34} viewBox="0 0 24 24">
                    <Path
                      d="M5.5 8.5a8 8 0 0 1 13 0M4.5 13.5a7.5 7.5 0 0 1 15 0v2M8 18.5c-.4-1.5-.5-3.2-.5-5a4.5 4.5 0 0 1 9 0c0 2 0 3.800-.4 5.500M12 13.500c0 2.500.1 4.500.8 6.500"
                      stroke={colors.accent}
                      strokeWidth={1.7}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </Svg>
                </Pressable>
              ) : null
            }
          />
        </Card>
        <Button kind="quiet" label={t('lock.forgot')} onPress={forgot} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.lg },
  card: { width: '100%', maxWidth: 360 },
  corner: { minWidth: minTouchTarget, minHeight: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
