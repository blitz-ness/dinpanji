/**
 * The intro: a short clip the pet plays on its own planet, from a sleeping seed to a full life. It
 * runs by itself on one clock and can be skipped at any moment. With reduced motion, or a screen
 * reader on, it shows the same scenes as still pictures and waits for the button. See ADR 76.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CLIP_MS, CUES, momentAt, STILLS, track, type Move } from '@/core/guide/clip';
import { usePetSettings } from '@/store/hooks';

import { Button } from '../components';
import { Shower } from '../cheer/Shower';
import { Emblem } from '../icons/Emblem';
import { useReducedMotion } from '../motion';
import { Pet } from '../pet/Pet';
import { Circle, Ellipse, G, Path, Svg } from '../pet/svg';
import { maxContentWidth, minTouchTarget, radius, space, type, world } from '../tokens';
import { Planet } from '../world/Planet';
import { SkyBack } from '../world/SkyBack';
import type { IntroSound } from './introSound';

const WHITE = '#FFFFFF';
const AREAS = ['😴', '📝', '🎯', '📚', '💰', '🤝'];
const BEAD = 52;
const HABITS = ['💧', '🚶', '📚'].map((emoji, i) => ({ id: String(i), emoji, angle: i * 60 }));
const SPOTS = HABITS.map(({ id, angle }) => ({ id, angle }));

/** Everything that moves, as values on the one clock. `w` and `h` are the screen, `size` the pet. */
function makeMoves(clock: Animated.Value, w: number, h: number, size: number, r: number) {
  const on = (start: number, ...moves: Move[]) => clock.interpolate({ ...track(start, moves), extrapolate: 'clamp' });
  const turn = (start: number, ...moves: Move[]) => {
    const { inputRange, outputRange } = track(start, moves);
    return clock.interpolate({ inputRange, outputRange: outputRange.map((d) => `${d}deg`), extrapolate: 'clamp' });
  };
  // Far away, the planet and the pet on it fit inside the ring of areas.
  const ring = Math.min(w * 0.37, 160, h * 0.19);
  const far = (ring * 0.46) / r;
  const farPet = (ring * 0.72) / (size * far);
  const top = h * 0.64;
  const middle = h * 0.56;
  return {
    ring,
    top,
    middle,
    dawn: on(0, [1200, 2600, 1], [12_700, 13_500, 0], [15_200, 16_000, 1]),
    day: on(0, [3500, 4700, 1], [9900, 10_900, 0]),
    sun: on(h * 0.4, [2300, 4600, 0], [9500, 10_700, h * 0.4], [15_300, 16_400, 0, 'pop']),
    sunSeen: on(0, [2000, 2800, 1], [9900, 10_700, 0], [15_200, 15_300, 1, 'linear']),
    cloud: on(-w, [0, 1000, 0], [1600, 3200, w]),
    drop: on(0, [1100, 1500, 1, 'fall']),
    dropSeen: on(0, [1080, 1100, 1, 'linear'], [1490, 1500, 0, 'linear']),
    drift: on(0, [3600, CLIP_MS, 1, 'linear']),
    // Habit by habit under the running pet, then slowly round while it is far away.
    roll: on(95, [3900, 5000, 17], [6100, 7100, -43], [8100, 9100, -103], [10_200, 16_200, -395]),
    away: on(1, [10_200, 11_200, far], [15_300, 16_200, 1]),
    down: on(0, [10_200, 11_200, middle + ring * 0.36 - r * far - top], [15_300, 16_200, 0]),
    pet: on(
      1,
      [2100, 2110, 0.75, 'linear'],
      [2110, 2500, 1, 'pop'],
      [5300, 5310, 0.82, 'linear'],
      [5310, 5700, 1, 'pop'],
      [7300, 7310, 0.82, 'linear'],
      [7310, 7700, 1, 'pop'],
      [9300, 9310, 0.82, 'linear'],
      [9310, 9700, 1, 'pop'],
      [10_200, 11_200, farPet],
      [15_300, 16_200, 1],
    ),
    orbit: turn(-30, [10_500, 15_600, 60, 'linear']),
    upright: turn(30, [10_500, 15_600, -60, 'linear']),
    beads: AREAS.map((_, i) => on(0, [10_900 + i * 180, 11_300 + i * 180, 1, 'pop'], [15_100, 15_400, 0])),
    // The phone comes down around everything, and at the end the pet's world comes out of it again.
    inside: on(1, [13_000, 13_800, 0.72], [15_300, 16_000, 1]),
    phone: on(3, [13_000, 13_800, 1], [15_300, 16_000, 3]),
    phoneSeen: on(0, [13_000, 13_300, 1], [15_300, 15_550, 0]),
    lock: on(0, [13_900, 14_300, 1, 'pop'], [15_100, 15_300, 0]),
  };
}

function Cloud({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 0.55} viewBox="0 0 120 66">
      <G>
        <Ellipse cx={60} cy={50} rx={56} ry={16} fill={WHITE} />
        <Circle cx={44} cy={32} r={24} fill={WHITE} />
        <Circle cx={76} cy={36} r={19} fill={WHITE} />
      </G>
    </Svg>
  );
}

/** The pictures. Says nothing to a screen reader: the line above does. */
function Film({ clock, at, still }: { clock: Animated.Value; at: number; still: boolean }) {
  const settings = usePetSettings();
  const { width: w, height: h } = useWindowDimensions();
  const size = Math.min(200, h * 0.25);
  const r = Math.min(250, Math.max(190, w * 0.56));
  const m = useMemo(() => makeMoves(clock, w, h, size, r), [clock, h, r, size, w]);
  const now = momentAt(at);
  // An act between two cues is over; the pet then does small things of its own.
  const cue = now.act ? { act: now.act, n: now.n } : undefined;
  const plants = useMemo(() => HABITS.map(({ id, emoji }, i) => ({ id, emoji, done: i < now.done })), [now.done]);
  const wide = (m.ring * 2 + BEAD) * 0.72 + 40;
  const phone = { width: wide, height: wide * 1.5 };
  const home = { top: m.top, left: w / 2 - r };
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.clip]}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      <SkyBack sky="night" />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: m.dawn }]}>
        <SkyBack sky="dawn" orb={false} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: m.day }]}>
        <SkyBack sky="day" orb={false} />
      </Animated.View>
      <Animated.View style={[styles.sun, { left: w * 0.8 - 45, top: h * 0.34, opacity: m.sunSeen, transform: [{ translateY: m.sun }] }]}>
        <View style={styles.sunCore} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: m.day }]}>
        {[0.36, 0.45].map((y, i) => (
          <Animated.View
            key={y}
            style={[
              styles.drifting,
              {
                top: h * y,
                transform: [
                  { translateX: m.drift.interpolate({ inputRange: [0, 1], outputRange: [w * (0.75 - i * 0.6), w * (-0.9 - i * 0.6)] }) },
                ],
              },
            ]}
          >
            <Cloud size={92 - i * 24} />
          </Animated.View>
        ))}
      </Animated.View>

      <Animated.View
        style={[StyleSheet.absoluteFill, { transformOrigin: `${w / 2}px ${m.middle}px 0px`, transform: [{ scale: m.inside }] }]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transformOrigin: `${w / 2}px ${m.top}px 0px`, transform: [{ translateY: m.down }, { scale: m.away }] },
          ]}
        >
          <View style={[styles.planet, home]}>
            <Planet radius={r} spin={{ spots: SPOTS, plants, turn: m.roll as unknown as Animated.Value, reduced: still }} />
          </View>
          <Animated.View
            style={[
              styles.pet,
              { left: w / 2 - size / 2, top: m.top - size * 0.92, width: size, height: size, transform: [{ scale: m.pet }] },
            ]}
          >
            {settings.hidden ? (
              <Emblem emoji="🌱" size={size * 0.7} />
            ) : (
              <Pet stage={now.stage} mood={now.asleep ? 'sleeping' : 'happy'} color={settings.color} traits={[]} size={size} cue={cue} />
            )}
          </Animated.View>
        </Animated.View>
        <Animated.View style={[styles.hub, { left: w / 2, top: m.middle, transform: [{ rotate: m.orbit }] }]}>
          {AREAS.map((emoji, i) => {
            const a = (i / AREAS.length) * 2 * Math.PI;
            return (
              <Animated.View
                key={emoji}
                style={[
                  styles.bead,
                  {
                    left: m.ring * Math.cos(a) - BEAD / 2,
                    top: m.ring * Math.sin(a) - BEAD / 2,
                    transform: [{ rotate: m.upright }, { scale: m.beads[i]! }],
                  },
                ]}
              >
                <Emblem emoji={emoji} size={32} />
              </Animated.View>
            );
          })}
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.rain, { left: w / 2 - 60, top: m.top - size * 1.55, transform: [{ translateX: m.cloud }] }]}>
        <Cloud size={120} />
      </Animated.View>
      <Animated.View
        style={[
          styles.rain,
          {
            left: w / 2 - 9,
            top: m.top - size * 1.25,
            opacity: m.dropSeen,
            transform: [{ translateY: m.drop.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.62] }) }],
          },
        ]}
      >
        <Svg width={18} height={24} viewBox="0 0 18 24">
          <Path d="M9 1c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14z" fill={world.water} />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          styles.phone,
          {
            ...phone,
            left: w / 2 - phone.width / 2,
            top: m.middle - phone.height / 2,
            opacity: m.phoneSeen,
            transform: [{ scale: m.phone }],
          },
        ]}
      >
        <View style={styles.speaker} />
        <Animated.View style={[styles.lock, { transform: [{ scale: m.lock }] }]}>
          <Svg width={30} height={30} viewBox="0 0 24 24">
            <Path d="M7.5 11V8a4.500 4.500 0 0 1 9 0v3" stroke={WHITE} strokeWidth={2.6} strokeLinecap="round" fill="none" />
            <Path d="M7 10.500h10a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6.500a2 2 0 0 1 2-2z" fill={WHITE} />
          </Svg>
        </Animated.View>
      </Animated.View>
      {now.beat === 'ready' && !still ? <Shower kind="confetti" /> : null}
    </View>
  );
}

function Speaker({ loud }: { loud: boolean }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill={WHITE} stroke={WHITE} strokeWidth={1.6} strokeLinejoin="round" />
      <Path
        d={loud ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11' : 'M15.500 9.500l5 5M20.500 9.500l-5 5'}
        stroke={WHITE}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/** One line, rising into place. Mounted afresh for each. */
function Line({ text, still }: { text: string; still: boolean }) {
  const [rise] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(rise, {
      toValue: 1,
      duration: still ? 0 : 320,
      easing: Easing.out(Easing.back(1.6)),
      useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [rise, still]);
  return (
    <Animated.View
      style={{
        opacity: rise.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
      }}
    >
      <Text accessibilityRole="header" style={[type.display, styles.line]}>
        {text}
      </Text>
    </Animated.View>
  );
}

export function Intro({ onClose }: { onClose: (tour: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const reduced = useReducedMotion();
  const { name } = usePetSettings();
  const [reader, setReader] = useState(false);
  const still = reduced || reader;
  const [clock] = useState(() => new Animated.Value(0));
  /** The last cue that has come. */
  const [cue, setCue] = useState(0);
  /** The picture shown when nothing moves by itself. */
  const [page, setPage] = useState(0);
  const at = still ? STILLS[page]! : cue;
  const { beat } = momentAt(at);
  const end = beat === 'ready';
  const sound = useRef<IntroSound | null>(null);
  const [loud, setLoud] = useState(true);
  const wanted = useRef(true);

  useEffect(() => {
    // The web can't tell, and always says yes.
    if (Platform.OS !== 'web') void AccessibilityInfo.isScreenReaderEnabled().then(setReader);
  }, []);
  useEffect(() => {
    if (still) return;
    clock.setValue(0);
    const run = Animated.timing(clock, { toValue: CLIP_MS, duration: CLIP_MS, easing: Easing.linear, useNativeDriver: true });
    const cues = CUES.map((c) => setTimeout(() => setCue(c.at), c.at));
    const began = Date.now();
    run.start();
    let gone = false;
    void import('../focus/Scenes')
      .then(({ playIntroSound }) => {
        if (gone) return;
        const track = playIntroSound(
          i18n.language,
          () => (Date.now() - began) / 1000,
          () => setLoud(false),
        );
        // Turned off before it had loaded.
        if (!wanted.current) track.setOn(false);
        sound.current = track;
      })
      .catch(() => undefined);
    return () => {
      run.stop();
      cues.forEach(clearTimeout);
      gone = true;
      sound.current?.stop();
    };
  }, [clock, i18n.language, still]);
  useEffect(() => {
    if (still) clock.setValue(STILLS[page]!);
  }, [clock, page, still]);

  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => onClose(false)}>
      <View style={styles.page}>
        <Film clock={clock} at={at} still={still} />
        <SafeAreaView style={styles.safe}>
          <View style={styles.top}>
            {still ? (
              <View />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(loud ? 'guide.soundOff' : 'guide.soundOn')}
                onPress={() => {
                  wanted.current = !loud;
                  sound.current?.setOn(!loud);
                  setLoud(!loud);
                }}
                style={styles.sound}
              >
                <Speaker loud={loud} />
              </Pressable>
            )}
            {end ? null : (
              <Pressable accessibilityRole="button" onPress={() => onClose(false)} style={styles.skip}>
                <Text style={[type.bodyStrong, styles.white]}>{t('guide.skip')}</Text>
              </Pressable>
            )}
          </View>
          <View accessibilityLiveRegion="polite" style={styles.words}>
            {beat ? (
              <Line
                key={beat}
                still={still}
                text={beat === 'hello' && !name ? t('guide.intro.hello.noName') : t(`guide.intro.${beat}.title`, { name })}
              />
            ) : null}
          </View>
          <View style={styles.keys}>
            {end ? (
              <>
                <Button kind="primary" label={t('guide.tourYes')} onPress={() => onClose(true)} />
                <Pressable accessibilityRole="button" onPress={() => onClose(false)} style={styles.no}>
                  <Text style={[type.bodyStrong, styles.ink]}>{t('guide.tourNo')}</Text>
                </Pressable>
              </>
            ) : still ? (
              <Button kind="primary" label={t('guide.next')} onPress={() => setPage(page + 1)} />
            ) : null}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  clip: { overflow: 'hidden' },
  sun: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,233,176,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunCore: { width: 62, height: 62, borderRadius: 31, backgroundColor: world.moon },
  drifting: { position: 'absolute', left: 0, opacity: 0.85 },
  planet: { position: 'absolute' },
  pet: { position: 'absolute', transformOrigin: '50% 92%', alignItems: 'center', justifyContent: 'flex-end' },
  // No size of its own, so the ring turns around its middle.
  hub: { position: 'absolute', width: 0, height: 0 },
  bead: {
    position: 'absolute',
    width: BEAD,
    height: BEAD,
    borderRadius: BEAD / 2,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rain: { position: 'absolute' },
  phone: {
    position: 'absolute',
    borderWidth: 9,
    borderColor: WHITE,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  speaker: { marginTop: 8, width: 54, height: 7, borderRadius: 4, backgroundColor: WHITE },
  lock: {
    marginBottom: -32,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1F8A4C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safe: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center', padding: space.lg },
  top: { minHeight: minTouchTarget, flexDirection: 'row', justifyContent: 'space-between' },
  sound: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0,0,0,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skip: {
    borderRadius: radius.full,
    backgroundColor: 'rgba(0,0,0,0.22)',
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1, paddingTop: space.sm },
  line: { textAlign: 'center', color: WHITE },
  white: { color: WHITE },
  ink: { color: '#17114A' },
  no: {
    minHeight: minTouchTarget + 4,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keys: { gap: space.sm },
});
