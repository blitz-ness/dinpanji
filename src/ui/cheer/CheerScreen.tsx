/**
 * The celebration itself: one full colour, the pet bursting in and doing a trick, and two or three
 * words. An ordinary one closes by itself, or sooner with a tap anywhere; a finished day and a new
 * stage wait for the button. With reduced motion it is a still picture.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cheerLook, type Cheer, type CheerEntrance } from '@/core/cheer/cheer';
import { useLocked } from '@/store/appLock';
import { usePet, usePetSettings } from '@/store/hooks';

import { Emblem } from '../icons/Emblem';
import { useReducedMotion } from '../motion';
import { Pet } from '../pet/Pet';
import type { PetCue } from '../pet/PetArt';
import { usePetText } from '../pet/usePetText';
import { maxContentWidth, minTouchTarget, radius, space, tints, type } from '../tokens';
import { Shower } from './Shower';

const OPEN_MS = 2300;
const WHITE = '#FFFFFF';

export function CheerScreen({ cheer, n, onClose }: { cheer: Cheer; n: number; onClose: () => void }) {
  const { t } = useTranslation();
  const locked = useLocked();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pet = usePet();
  const settings = usePetSettings();
  const words = usePetText(pet, settings.name);
  const look = cheerLook(n);
  const small = cheer.kind === 'done';
  const [fade] = useState(() => new Animated.Value(0));
  const [enter] = useState(() => new Animated.Value(0));
  const [cue, setCue] = useState<PetCue>({ act: look.act, n: 0 });

  const title =
    cheer.kind === 'done'
      ? t(`cheer.praise.${look.praise}`)
      : cheer.kind === 'dayDone'
        ? t('cheer.dayDone')
        : t(pet.stage === 'hatchling' ? 'cheer.hatched' : 'cheer.grew', { name: words.displayName, stage: words.stage });
  const line = cheer.kind === 'done' ? cheer.name : undefined;

  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(fade, { toValue: 0, duration: reduced ? 0 : 180, useNativeDriver: true }).start(onClose);
  }, [fade, onClose, reduced]);

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: reduced ? 0 : 140, useNativeDriver: true }).start();
    if (reduced) enter.setValue(1);
    else Animated.spring(enter, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }).start();
  }, [enter, fade, reduced]);

  // The trick starts once the pet has landed. A big one keeps going with the next tricks until it is closed.
  useEffect(() => {
    let round = 0;
    const play = () => {
      round += 1;
      setCue({ act: cheerLook(n + round - 1).act, n: round });
    };
    const first = setTimeout(play, 320);
    const again = small ? undefined : setInterval(play, 2600);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [n, small]);

  useEffect(() => {
    if (!small) return;
    const timer = setTimeout(close, OPEN_MS);
    return () => clearTimeout(timer);
  }, [small, close]);

  // Android and the web read the live region around this; iOS has none.
  const spoken = line ? `${title} ${line}` : title;
  useEffect(() => {
    if (Platform.OS === 'ios' && small) AccessibilityInfo.announceForAccessibility(spoken);
  }, [small, spoken]);

  const size = Math.min(280, width * 0.66, height * 0.36);
  const tint = tints[look.tint];
  const body = (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: fade }]}>
      {reduced ? null : <Shower kind={look.shower} />}
      {small ? (
        <Pressable accessible={false} tabIndex={-1} importantForAccessibility="no" onPress={close} style={StyleSheet.absoluteFill} />
      ) : null}
      <SafeAreaView style={styles.page} pointerEvents="box-none">
        <View style={styles.middle} pointerEvents="none">
          <View style={[styles.stage, { width: size * 1.16, height: size * 1.16 }]}>
            <Animated.View style={[StyleSheet.absoluteFill, styles.halo, { transform: [{ scale: enter }] }]} />
            <Animated.View style={{ transform: entrance(look.entrance, enter, width, height) }}>
              {settings.hidden ? (
                <Emblem emoji={cheer.kind === 'done' ? cheer.emoji : '🎉'} size={size * 0.7} />
              ) : (
                <Pet
                  stage={pet.stage}
                  mood="happy"
                  color={settings.color}
                  traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
                  size={size}
                  cue={cue}
                />
              )}
            </Animated.View>
            {cheer.kind === 'done' && !settings.hidden ? (
              <Animated.View style={[styles.badge, { transform: [{ scale: enter }] }]}>
                <Emblem emoji={cheer.emoji} size={38} />
              </Animated.View>
            ) : null}
          </View>
          <Text accessibilityRole="header" style={[styles.title, styles.center]}>
            {title}
          </Text>
          {line ? (
            <Text numberOfLines={3} style={[type.section, styles.center, styles.white]}>
              {line}
            </Text>
          ) : null}
        </View>
        {small ? null : (
          <Pressable accessibilityRole="button" onPress={close} style={({ pressed }) => [styles.go, { opacity: pressed ? 0.8 : 1 }]}>
            <Text style={[type.bodyStrong, { color: tint }]}>{t('cheer.go')}</Text>
          </Pressable>
        )}
      </SafeAreaView>
    </Animated.View>
  );
  // A big one is a real dialog, so focus and the back key belong to it. A small one leaves both where they were.
  return small ? (
    body
  ) : (
    <Modal visible={!locked} transparent animationType="none" onRequestClose={close}>
      {body}
    </Modal>
  );
}

function entrance(kind: CheerEntrance, enter: Animated.Value, width: number, height: number) {
  const from = (start: number) => enter.interpolate({ inputRange: [0, 1], outputRange: [start, 0] });
  const turn = enter.interpolate({ inputRange: [0, 1], outputRange: ['-540deg', '0deg'] });
  switch (kind) {
    case 'rise':
      return [{ translateY: from(height * 0.7) }];
    case 'drop':
      return [{ translateY: from(-height * 0.7) }];
    case 'roll':
      return [{ translateX: from(-width * 0.8) }, { rotate: turn }];
    case 'grow':
      return [{ scale: enter }];
  }
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', padding: space.xl },
  middle: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignItems: 'center', justifyContent: 'center', gap: space.md },
  stage: { alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  halo: { borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.24)' },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 40, lineHeight: 52, fontWeight: '800', color: WHITE },
  center: { textAlign: 'center' },
  white: { color: WHITE },
  go: {
    width: '100%',
    maxWidth: maxContentWidth,
    minHeight: minTouchTarget + 8,
    borderRadius: radius.full,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
