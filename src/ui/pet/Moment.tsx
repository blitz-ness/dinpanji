/**
 * The full-screen moment for a finished day or a new stage: the pet, large and dancing, two short
 * lines and one button. Leaves drift down once; with reduced motion nothing moves.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MomentKind, PetState } from '@/core/pet';
import type { PetSettings } from '@/store/hooks';

import { Button } from '../components';
import { useColors } from '../theme';
import { maxContentWidth, petPalette, space, type } from '../tokens';
import { PetArt } from './PetArt';
import { usePetText } from './usePetText';

const DANCE = { act: 'dance', n: 1 } as const;

export function Moment({
  kind,
  pet,
  settings,
  done,
  reduced,
  onClose,
}: {
  kind: MomentKind;
  pet: PetState;
  settings: PetSettings;
  done: number;
  /** Must be known before this opens: changing the animation half way leaves the dialog without focus or Escape on the web. */
  reduced: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const words = usePetText(pet, settings.name);
  const name = words.displayName;
  const grew = kind === 'grew';
  return (
    <Modal visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose}>
      <SafeAreaView style={[styles.page, { backgroundColor: colors.sky1 }]}>
        {reduced ? null : <FallingLeaves />}
        <ScrollView contentContainerStyle={styles.content}>
          <PetArt
            stage={pet.stage}
            mood="happy"
            color={settings.color}
            traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
            size={Math.min(300, width * 0.72, height * 0.42)}
            cue={DANCE}
          />
          <Text accessibilityRole="header" style={[type.display, styles.center, { color: colors.text }]}>
            {grew ? t(pet.stage === 'hatchling' ? 'moment.hatched' : 'moment.grew', { name, stage: words.stage }) : t('moment.dayDone')}
          </Text>
          <Text style={[type.body, styles.center, { color: colors.text }]}>
            {grew ? words.next : t('moment.dayDoneBody', { count: done, name })}
          </Text>
        </ScrollView>
        <View style={styles.foot}>
          <Button kind="primary" label={t('moment.go')} onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const LEAVES = Array.from({ length: 14 }, (_, i) => ({
  // Spread by the golden ratio, so they never line up in rows.
  left: `${Math.round(((i * 0.618) % 1) * 96)}%` as const,
  delay: (i * 137) % 900,
  size: 12 + ((i * 5) % 10),
  color: [petPalette.moss.body, petPalette.sun.body, petPalette.plum.body, petPalette.cheek][i % 4],
  spin: i % 2 === 0 ? '260deg' : '-220deg',
}));

function FallingLeaves() {
  const { height } = useWindowDimensions();
  const [fall] = useState(() => LEAVES.map(() => new Animated.Value(0)));
  useEffect(() => {
    const all = Animated.parallel(
      fall.map((value, i) =>
        Animated.timing(value, {
          toValue: 1,
          delay: LEAVES[i]!.delay,
          duration: 2600,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    );
    all.start();
    return () => all.stop();
  }, [fall]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {LEAVES.map((leaf, i) => (
        <Animated.View
          key={i}
          style={[
            styles.leaf,
            {
              left: leaf.left,
              width: leaf.size,
              height: leaf.size,
              backgroundColor: leaf.color,
              opacity: fall[i]!.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: fall[i]!.interpolate({ inputRange: [0, 1], outputRange: [-40, height * 0.9] }) },
                { rotate: fall[i]!.interpolate({ inputRange: [0, 1], outputRange: ['0deg', leaf.spin] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    padding: space.xl,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  center: { textAlign: 'center' },
  foot: { padding: space.lg, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  leaf: {
    position: 'absolute',
    top: 0,
    borderTopLeftRadius: 999,
    borderBottomRightRadius: 999,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 3,
  },
});
