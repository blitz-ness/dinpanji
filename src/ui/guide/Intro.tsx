/**
 * The intro: the pet shows in six short scenes what the app is for. It moves on by itself like a
 * story and can be skipped at any moment. With reduced motion, or a screen reader on, it waits for
 * the button instead.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SCENE_MS, SCENES, type SceneKey } from '@/core/guide/guide';
import type { PetStageId } from '@/core/pet';
import type { PetAct } from '@/core/pet/acts';
import { usePetSettings } from '@/store/hooks';

import { Button } from '../components';
import { useFormat } from '../format';
import { Emblem } from '../icons/Emblem';
import { useReducedMotion } from '../motion';
import { Pet } from '../pet/Pet';
import { Path, Svg } from '../pet/svg';
import { maxContentWidth, minTouchTarget, radius, space, type, type Sky } from '../tokens';
import { SkyBack } from '../world/SkyBack';

const WHITE = '#FFFFFF';
const LOOK: Record<SceneKey, { sky: Sky; stages: readonly PetStageId[]; act: PetAct }> = {
  hello: { sky: 'dawn', stages: ['seed', 'hatchling'], act: 'wave' },
  habit: { sky: 'day', stages: ['hatchling'], act: 'cheer' },
  grow: { sky: 'day', stages: ['hatchling', 'sprout', 'young', 'adult'], act: 'bounce' },
  areas: { sky: 'dusk', stages: ['young'], act: 'look' },
  yours: { sky: 'night', stages: ['young'], act: 'hug' },
  ready: { sky: 'night', stages: ['hatchling'], act: 'dance' },
};
const AREAS = ['😴', '📝', '🎯', '📚', '💰', '🤝'];
const HABITS = ['💧', '🚶', '📚'];

/** Grows into place after `delay`. With reduced motion it is simply there. */
function Pop({ delay, still, children }: { delay: number; still: boolean; children: ReactNode }) {
  const [scale] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) {
      scale.setValue(1);
      return;
    }
    const grow = Animated.spring(scale, { toValue: 1, delay, friction: 6, tension: 80, useNativeDriver: true });
    grow.start();
    return () => grow.stop();
  }, [delay, scale, still]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

function Tick() {
  return (
    <View style={styles.tick}>
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Path d="M5 13l5 5 9-11" stroke={WHITE} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

/** The pet and what it shows in one scene. Mounted afresh for each, so its timers start over. */
function Stage({ scene, still, size }: { scene: SceneKey; still: boolean; size: number }) {
  const settings = usePetSettings();
  const { stages, act } = LOOK[scene];
  const [at, setAt] = useState(0);
  const last = stages.length - 1;
  const stage = stages[still ? last : at]!;
  useEffect(() => {
    if (still || at >= last) return;
    const id = setTimeout(() => setAt(at + 1), 900);
    return () => clearTimeout(id);
  }, [at, last, still]);
  // The act plays once the pet is there, and again each time it has grown.
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setN((v) => v + 1), 350);
    return () => clearTimeout(id);
  }, [at]);
  const ring = size * 0.74;
  return (
    <View
      style={[styles.stage, { height: size * 1.7 }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      <View style={[styles.halo, { width: size * 1.2, height: size * 1.2 }]} />
      {settings.hidden ? (
        <Emblem emoji="🌱" size={size * 0.7} />
      ) : (
        <Pet stage={stage} mood="happy" color={settings.color} traits={[]} size={size} cue={{ act, n }} />
      )}
      {scene === 'areas'
        ? AREAS.map((emoji, i) => {
            const a = (i / AREAS.length) * 2 * Math.PI - Math.PI / 2;
            return (
              <View
                key={emoji}
                style={[styles.around, { transform: [{ translateX: ring * Math.cos(a) }, { translateY: ring * Math.sin(a) }] }]}
              >
                <Pop delay={300 + i * 220} still={still}>
                  <View style={styles.bead}>
                    <Emblem emoji={emoji} size={36} />
                  </View>
                </Pop>
              </View>
            );
          })
        : null}
      {scene === 'habit' ? (
        <View style={styles.habits}>
          {HABITS.map((emoji, i) => (
            <Pop key={emoji} delay={200 + i * 150} still={still}>
              <View style={styles.bead}>
                <Emblem emoji={emoji} size={36} />
                <View style={styles.corner}>
                  <Pop delay={1100 + i * 650} still={still}>
                    <Tick />
                  </Pop>
                </View>
              </View>
            </Pop>
          ))}
        </View>
      ) : null}
      {scene === 'yours' ? (
        <View style={styles.habits}>
          {['📱', '💻'].map((emoji, i) => (
            <Pop key={emoji} delay={400 + i * 500} still={still}>
              <View style={styles.bead}>
                <Emblem emoji={emoji} size={36} />
              </View>
            </Pop>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function Intro({ onClose }: { onClose: (tour: boolean) => void }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { width, height, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const { name } = usePetSettings();
  const [at, setAt] = useState(0);
  const [reader, setReader] = useState(false);
  const [bar] = useState(() => new Animated.Value(0));
  const scene = SCENES[at]!;
  const end = at === SCENES.length - 1;
  const still = reduced || reader;

  useEffect(() => {
    // The web can't tell, and always says yes.
    if (Platform.OS !== 'web') void AccessibilityInfo.isScreenReaderEnabled().then(setReader);
  }, []);
  useEffect(() => {
    bar.setValue(still || end ? 1 : 0);
    if (still || end) return;
    const run = Animated.timing(bar, { toValue: 1, duration: SCENE_MS, easing: Easing.linear, useNativeDriver: true });
    run.start(({ finished }) => finished && setAt(at + 1));
    return () => run.stop();
  }, [at, bar, end, still]);

  // Small screens and large letters leave less room for the pet.
  const size = Math.min(230, width * 0.52, (height * (height < 700 ? 0.22 : 0.27)) / Math.max(1, fontScale));
  const go = (to: number) => setAt(Math.min(SCENES.length - 1, Math.max(0, to)));
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => onClose(false)}>
      <View style={styles.page}>
        <SkyBack sky={LOOK[scene].sky} orb={false} />
        {/* Like a story: a tap on the right goes on, on the left goes back. Plain views, so neither the
            keyboard nor a screen reader stops on them: the button does the same for everyone else. */}
        <View style={[StyleSheet.absoluteFill, styles.sides]}>
          <View onStartShouldSetResponder={() => true} onResponderRelease={() => go(at - 1)} style={styles.back} />
          <View onStartShouldSetResponder={() => true} onResponderRelease={() => go(at + 1)} style={styles.forward} />
        </View>
        <SafeAreaView style={styles.safe} pointerEvents="box-none">
          <View
            style={styles.bars}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t('guide.part', { n: f.number(at + 1), total: f.number(SCENES.length) })}
          >
            {SCENES.map((s, i) => (
              <View key={s} style={styles.track}>
                {i < at ? <View style={[styles.fill, styles.full]} /> : null}
                {i === at ? (
                  <Animated.View style={[styles.fill, styles.full, { transformOrigin: 'left', transform: [{ scaleX: bar }] }]} />
                ) : null}
              </View>
            ))}
          </View>
          <View style={styles.top} pointerEvents="box-none">
            {end ? null : (
              <Pressable accessibilityRole="button" onPress={() => onClose(false)} style={styles.skip}>
                <Text style={[type.bodyStrong, styles.white]}>{t('guide.skip')}</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.middle} pointerEvents="none">
            <Stage key={scene} scene={scene} still={still} size={size} />
            <View accessibilityLiveRegion="polite" style={styles.words}>
              <Text accessibilityRole="header" style={[type.display, styles.center, styles.white]}>
                {scene === 'hello' && !name ? t('guide.intro.hello.noName') : t(`guide.intro.${scene}.title`, { name })}
              </Text>
              <Text style={[type.section, styles.center, styles.white]}>{t(`guide.intro.${scene}.line`)}</Text>
            </View>
          </View>
          <View style={styles.keys}>
            {end ? (
              <>
                <Button kind="primary" label={t('guide.tourYes')} onPress={() => onClose(true)} />
                <Pressable accessibilityRole="button" onPress={() => onClose(false)} style={styles.skip}>
                  <Text style={[type.bodyStrong, styles.white]}>{t('guide.tourNo')}</Text>
                </Pressable>
              </>
            ) : (
              <Button kind="primary" label={t('guide.next')} onPress={() => go(at + 1)} />
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  sides: { flexDirection: 'row' },
  back: { flex: 1 },
  forward: { flex: 2 },
  safe: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center', padding: space.lg },
  bars: { flexDirection: 'row', gap: space.xs },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.35)' },
  fill: { height: 4, backgroundColor: WHITE },
  full: { width: '100%' },
  top: { minHeight: minTouchTarget, alignItems: 'flex-end' },
  skip: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  stage: { alignItems: 'center', justifyContent: 'center', width: '100%' },
  halo: { position: 'absolute', borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.18)' },
  around: { position: 'absolute' },
  bead: { width: 60, height: 60, borderRadius: 30, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  habits: { position: 'absolute', bottom: 0, flexDirection: 'row', gap: space.md },
  corner: { position: 'absolute', right: -4, top: -4 },
  tick: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#1F8A4C', alignItems: 'center', justifyContent: 'center' },
  words: { gap: space.sm, minHeight: 150 },
  center: { textAlign: 'center' },
  white: { color: WHITE },
  keys: { gap: space.xs },
});
