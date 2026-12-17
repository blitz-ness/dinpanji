/**
 * The pet: a leafy creature drawn in code and rigged in layers. Stage sets its shape, mood sets
 * its face and traits add what it wears; on top of that it breathes, shifts its weight, blinks and
 * plays short acts (a wave, a jog, a dance) that suit the page and how you are. See ADR 57 and 63.
 *
 * Every layer is its own drawing inside an Animated.View, so all motion is transforms and opacity
 * on the native thread. With reduced motion on, the pet holds still poses instead.
 */
import { useIsFocused } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';

import type { PetColor, PetStageId, PetTrait } from '@/core/pet';
import { faceFor, greeting, idleAct, isAsleep, pace, type PetAct, type PetPose } from '@/core/pet/acts';
import type { PetCondition } from '@/core/pet/condition';

import { useReducedMotion } from '../motion';
import { petPalette as P } from '../tokens';
import { Arm, Body, Burst, EyeWhites, FaceFront, Glow, Hat, Leaves, LineEyes, Pupils, Soil, Zzz } from './petParts';
import { GROUND, shapeFor } from './petShape';
import { Ellipse, Svg } from './svg';

/** An act to play now. Raise `n` to play it again. */
export interface PetCue {
  act: PetAct;
  n: number;
}

export interface PetArtProps {
  stage: PetStageId;
  mood: PetPose;
  color: PetColor;
  traits: PetTrait[];
  size: number;
  cue?: PetCue;
  /** What belongs to the page it is on. Pass the same array each time. */
  does?: readonly PetAct[];
  /** How you are today; see LivePet. */
  condition?: PetCondition;
}

const NOTHING: readonly PetAct[] = [];
/** Heavy lids: how far open the eyes are when you are tired. */
const SLEEPY = 0.62;

/** The acts with something flying out around it. */
const BURSTS: ReadonlySet<PetAct> = new Set<PetAct>(['cheer', 'dance', 'giggle', 'flip', 'twirl', 'bounce', 'pump', 'hug']);

type Values = ReturnType<typeof makeValues>;

function makeValues() {
  const sway = new Animated.Value(0);
  const armL = new Animated.Value(0);
  const armR = new Animated.Value(0);
  const swing = Animated.multiply(sway, 0.05);
  return {
    breath: new Animated.Value(0),
    sway,
    /** The arms as drawn: the act's own move, and a little swing with the body. Only ever interpolated, which a sum does as a value does. */
    swingL: Animated.subtract(armL, swing) as unknown as Animated.Value,
    swingR: Animated.add(armR, swing) as unknown as Animated.Value,
    blink: new Animated.Value(1),
    lookX: new Animated.Value(0),
    lookY: new Animated.Value(0),
    /** 0 hangs down, 1 points up. */
    armL,
    armR,
    hop: new Animated.Value(0),
    /** Below 0 it is squashed, above 0 stretched. */
    squash: new Animated.Value(0),
    tilt: new Animated.Value(0),
    burst: new Animated.Value(0),
    /** One full turn, head over heels. */
    flip: new Animated.Value(0),
    /** One full turn on the spot. */
    twirl: new Animated.Value(0),
  };
}

const to = (value: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.quad)) =>
  Animated.timing(value, { toValue, duration, easing, useNativeDriver: true });
const settle = (value: Animated.Value, toValue = 0) => Animated.spring(value, { toValue, friction: 5, tension: 90, useNativeDriver: true });
const { sequence, parallel, delay } = Animated;

/** Crouch, jump, land: the same three beats at any height. */
function jump(v: Values, height: number) {
  return sequence([
    to(v.squash, -1, 90),
    parallel([to(v.hop, height, 190, Easing.out(Easing.quad)), to(v.squash, 0.8, 120)]),
    parallel([to(v.hop, 0, 170, Easing.in(Easing.quad)), to(v.squash, 0, 170)]),
    to(v.squash, -0.8, 70),
    settle(v.squash),
  ]);
}

function move(v: Values, act: PetAct): Animated.CompositeAnimation {
  const burst = to(v.burst, 1, 900, Easing.out(Easing.cubic));
  switch (act) {
    case 'wave':
      return sequence([
        parallel([to(v.armR, 1, 200), to(v.tilt, -0.6, 200)]),
        ...[0.72, 1, 0.72, 1].map((a) => to(v.armR, a, 150)),
        parallel([settle(v.armR), settle(v.tilt)]),
      ]);
    case 'cheer':
      return parallel([
        burst,
        sequence([parallel([to(v.armL, 1, 160), to(v.armR, 1, 160)]), delay(700), parallel([settle(v.armL), settle(v.armR)])]),
        sequence([jump(v, 1), jump(v, 0.5)]),
      ]);
    case 'dance': {
      const step = (side: 1 | -1) =>
        parallel([
          to(v.tilt, side, 190),
          to(v.armL, side === 1 ? 0.95 : 0.35, 190),
          to(v.armR, side === 1 ? 0.35 : 0.95, 190),
          sequence([to(v.hop, 0.35, 95), to(v.hop, 0, 95)]),
        ]);
      return parallel([
        burst,
        sequence([step(1), step(-1), step(1), step(-1), step(1), step(-1), parallel([settle(v.tilt), settle(v.armL), settle(v.armR)])]),
      ]);
    }
    case 'stretch':
      return sequence([
        parallel([to(v.armL, 0.95, 450), to(v.armR, 0.95, 450), to(v.squash, 1.1, 450)]),
        delay(500),
        parallel([settle(v.armL), settle(v.armR), settle(v.squash)]),
      ]);
    case 'yawn':
      return sequence([parallel([to(v.armR, 0.6, 400), to(v.squash, 0.6, 500)]), delay(600), parallel([settle(v.armR), settle(v.squash)])]);
    case 'wiggle':
      return sequence([...[0.5, -0.5, 0.5, -0.5].map((a) => to(v.tilt, a, 120)), settle(v.tilt)]);
    case 'giggle':
      return parallel([
        burst,
        sequence([to(v.squash, -1.1, 110), settle(v.squash)]),
        sequence([...[0.4, -0.4, 0.4, -0.4].map((a) => to(v.tilt, a, 90)), settle(v.tilt)]),
      ]);
    case 'flip':
      return parallel([
        burst,
        sequence([
          to(v.squash, -1, 120),
          parallel([
            to(v.armL, 1, 120),
            to(v.armR, 1, 120),
            to(v.squash, 0.4, 120),
            sequence([to(v.hop, 2.6, 300, Easing.out(Easing.quad)), to(v.hop, 0, 280, Easing.in(Easing.quad))]),
            to(v.flip, 1, 580),
          ]),
          to(v.squash, -1, 70),
          parallel([settle(v.squash), delay(500)]),
          parallel([settle(v.armL), settle(v.armR)]),
        ]),
      ]);
    case 'twirl':
      return parallel([
        burst,
        sequence([
          parallel([to(v.armL, 0.6, 160), to(v.armR, 0.6, 160), to(v.squash, 0.5, 160)]),
          parallel([to(v.twirl, 2, 900), sequence([to(v.hop, 0.5, 450), to(v.hop, 0, 450)])]),
          parallel([to(v.armL, 1, 140), to(v.armR, 1, 140), settle(v.squash)]),
          delay(300),
          parallel([settle(v.armL), settle(v.armR)]),
        ]),
      ]);
    case 'bounce':
      return parallel([burst, sequence([jump(v, 0.5), jump(v, 1), jump(v, 1.7)])]);
    case 'pump': {
      const punch = (arm: Animated.Value, side: 1 | -1) =>
        sequence([
          parallel([to(arm, 1, 110), to(v.tilt, side * 0.5, 110), to(v.hop, 0.3, 110)]),
          parallel([to(arm, 0.3, 130), to(v.hop, 0, 130)]),
        ]);
      return parallel([
        burst,
        sequence([
          punch(v.armR, -1),
          punch(v.armL, 1),
          punch(v.armR, -1),
          punch(v.armL, 1),
          parallel([settle(v.armL), settle(v.armR), settle(v.tilt)]),
        ]),
      ]);
    }
    case 'hop':
      return sequence([jump(v, 0.45), jump(v, 0.6)]);
    case 'jog': {
      const stride = (front: Animated.Value, behind: Animated.Value, side: 1 | -1) =>
        parallel([
          to(front, 0.5, 150),
          to(behind, 0.05, 150),
          to(v.tilt, side * 0.25, 150),
          sequence([to(v.hop, 0.28, 75), to(v.hop, 0, 75)]),
        ]);
      const left = () => stride(v.armL, v.armR, 1);
      const right = () => stride(v.armR, v.armL, -1);
      return sequence([
        ...[left, right, left, right, left, right, left, right, left, right].map((s) => s()),
        parallel([settle(v.armL), settle(v.armR), settle(v.tilt)]),
      ]);
    }
    case 'clap': {
      const clap = () =>
        sequence([
          parallel([to(v.armL, 0.85, 110), to(v.armR, 0.85, 110), to(v.squash, 0.4, 110)]),
          parallel([to(v.armL, 1.08, 90), to(v.armR, 1.08, 90), to(v.squash, -0.3, 90)]),
        ]);
      return sequence([clap(), clap(), clap(), clap(), parallel([settle(v.armL), settle(v.armR), settle(v.squash)])]);
    }
    case 'think':
      return sequence([
        parallel([to(v.armR, 0.72, 300), to(v.tilt, 0.45, 350), to(v.lookX, 0.6, 300), to(v.lookY, -1, 300)]),
        delay(900),
        parallel([to(v.lookX, -0.6, 350), to(v.tilt, 0.2, 350)]),
        delay(700),
        parallel([settle(v.armR), settle(v.tilt), to(v.lookX, 0, 220), to(v.lookY, 0, 220)]),
      ]);
    case 'read': {
      // Along a line, back to its start and on to the next.
      const line = () => sequence([to(v.lookX, 0.9, 650, Easing.linear), to(v.lookX, -0.9, 160)]);
      return sequence([
        parallel([to(v.lookY, 1, 220), to(v.lookX, -0.9, 220), to(v.armL, 0.28, 260), to(v.armR, 0.28, 260), to(v.tilt, -0.15, 260)]),
        line(),
        line(),
        line(),
        parallel([to(v.lookX, 0, 200), to(v.lookY, 0, 200), settle(v.armL), settle(v.armR), settle(v.tilt)]),
      ]);
    }
    case 'nod': {
      const dip = () => sequence([to(v.squash, -0.45, 230), to(v.squash, 0.1, 260)]);
      return sequence([dip(), dip(), dip(), settle(v.squash)]);
    }
    case 'inhale':
      return sequence([
        parallel([to(v.armL, 0.5, 1900), to(v.armR, 0.5, 1900), to(v.squash, 1, 1900)]),
        delay(350),
        parallel([to(v.armL, 0, 2300), to(v.armR, 0, 2300), to(v.squash, -0.25, 2300)]),
        settle(v.squash),
      ]);
    case 'hug':
      return parallel([
        burst,
        sequence([
          parallel([to(v.armL, 0.5, 260), to(v.armR, 0.5, 260), to(v.squash, 0.3, 260)]),
          parallel([to(v.armL, 0.12, 260), to(v.armR, 0.12, 260), to(v.squash, -0.5, 260)]),
          to(v.tilt, 0.35, 420),
          to(v.tilt, -0.35, 640),
          parallel([settle(v.armL), settle(v.armR), settle(v.squash), settle(v.tilt)]),
        ]),
      ]);
    case 'stir':
      return sequence([
        parallel([to(v.tilt, 0.35, 900), to(v.squash, -0.35, 900), to(v.armR, 0.14, 900)]),
        delay(1400),
        parallel([to(v.tilt, 0, 1100), to(v.squash, 0, 1100), to(v.armR, 0, 1100)]),
      ]);
    case 'look':
      return sequence([
        parallel([to(v.lookX, -1, 180), to(v.tilt, -0.3, 260)]),
        delay(650),
        parallel([to(v.lookX, 1, 240), to(v.tilt, 0.3, 300)]),
        delay(650),
        parallel([to(v.lookX, 0, 180), settle(v.tilt)]),
      ]);
  }
}

export const PetArt = memo(function PetArt({ stage, mood, color, traits, size, cue, does = NOTHING, condition = 'steady' }: PetArtProps) {
  const reduced = useReducedMotion();
  const seen = useIsFocused();
  const [v] = useState(makeValues);
  const [act, setAct] = useState<PetAct | null>(null);
  const playing = useRef<{ stop: () => void } | null>(null);
  const last = useRef<PetAct | null>(null);
  const alive = seen && !reduced;
  const s = shapeFor(stage);
  const face = faceFor(mood, act, condition);
  const speed = pace(mood, condition);
  const lids = condition === 'tired' ? SLEEPY : 1;
  const asleep = isAsleep(mood);
  const focusing = mood === 'focusing';

  const play = useCallback(
    (next: PetAct) => {
      playing.current?.stop();
      for (const value of [v.armL, v.armR, v.hop, v.squash, v.tilt, v.lookX, v.lookY, v.burst, v.flip, v.twirl]) value.setValue(0);
      last.current = next;
      setAct(next);
      if (reduced) {
        // A still pose for a moment, then back to rest.
        const up = faceFor(mood, next) === 'joy' ? 1 : 0;
        v.armL.setValue(up);
        v.armR.setValue(next === 'wave' ? 1 : up);
        const timer = setTimeout(() => {
          v.armL.setValue(0);
          v.armR.setValue(0);
          playing.current = null;
          setAct(null);
        }, 1600);
        playing.current = { stop: () => clearTimeout(timer) };
        return;
      }
      const motion = move(v, next);
      playing.current = motion;
      motion.start(({ finished }) => {
        if (!finished) return;
        playing.current = null;
        setAct(null);
      });
    },
    [reduced, mood, v],
  );

  useEffect(() => () => playing.current?.stop(), []);

  // An act asked for from outside: a check-in, a pat.
  const cueAct = cue?.act;
  const cueN = cue?.n ?? 0;
  const lastCue = useRef(0);
  useEffect(() => {
    if (!cueAct || cueN === lastCue.current) return;
    lastCue.current = cueN;
    play(cueAct);
  }, [cueAct, cueN, play]);

  // Breathing and swaying never stop while it is on screen. Their pace is yours; asleep, both slow down.
  useEffect(() => {
    if (!alive) return;
    const breathing = Animated.loop(sequence([to(v.breath, 1, 1500 * speed), to(v.breath, 0, 1500 * speed)]));
    const swaying = Animated.loop(sequence([to(v.sway, 1, 900 * speed), to(v.sway, -1, 1800 * speed), to(v.sway, 0, 900 * speed)]));
    breathing.start();
    swaying.start();
    return () => {
      breathing.stop();
      swaying.stop();
      v.breath.setValue(0);
      v.sway.setValue(0);
    };
  }, [alive, speed, v]);

  // Blinks and little acts of its own, at uneven times so it never looks like a loop.
  useEffect(() => {
    v.blink.setValue(lids);
    if (!alive) return;
    let blinkTimer: ReturnType<typeof setTimeout>;
    let idleTimer: ReturnType<typeof setTimeout>;
    const blink = () => {
      sequence([to(v.blink, 0.08, 70 * speed), to(v.blink, lids, 110 * speed)]).start();
      blinkTimer = setTimeout(blink, 2200 + Math.random() * 3200);
    };
    const rest = () => (3200 + Math.random() * 3300) * speed;
    const idle = () => {
      // A cheer or a pat in progress is never cut short.
      if (!playing.current) play(idleAct(mood, condition, does, last.current, Math.random()));
      idleTimer = setTimeout(idle, rest());
    };
    const hello = () => {
      const act = greeting(mood, condition, does);
      if (act && !playing.current) play(act);
      idleTimer = setTimeout(idle, 2000 + rest());
    };
    blinkTimer = setTimeout(blink, 1500);
    idleTimer = setTimeout(hello, 600);
    return () => {
      clearTimeout(blinkTimer);
      clearTimeout(idleTimer);
    };
  }, [alive, condition, does, lids, mood, play, speed, v]);

  const turn = (value: Animated.Value, range: [number, number], degrees: [number, number]) =>
    value.interpolate({ inputRange: range, outputRange: degrees.map((d) => `${d}deg`) });
  const unit = size / 200;
  const lookUnit = s.eyeR * 0.3 * unit;
  const shoulder = (side: 1 | -1) => `${(100 + side * s.w * 0.86) / 2}% ${s.armY / 2}%`;
  const foot = `50% ${GROUND / 2}%`;
  const party = mood === 'welcomeBack';
  const cap = traits.includes('learner') && !party;
  const limbs = stage !== 'seed';

  return (
    <View
      style={{ width: size, height: size }}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {stage === 'sage' || traits.includes('calm') ? (
        <Layer>
          <Glow s={s} />
        </Layer>
      ) : null}
      <Layer
        style={{
          transformOrigin: foot,
          transform: [{ scaleX: v.hop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7], extrapolateRight: 'clamp' }) }],
        }}
      >
        <Ellipse cx={100} cy={GROUND + 5} rx={stage === 'seed' ? 66 : s.w * 1.02} ry={8} fill={P.ink} opacity={0.13} />
      </Layer>

      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transformOrigin: foot,
            transform: [
              { translateY: v.hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.13] }) },
              { rotate: turn(v.tilt, [-1, 1], [-10, 10]) },
              // Shifting its weight from foot to foot.
              { rotate: turn(v.sway, [-1, 1], asleep ? [-0.5, 0.5] : [-1.8, 1.8]) },
              { scaleX: v.squash.interpolate({ inputRange: [-1, 1], outputRange: [1.08, 0.94] }) },
              { scaleY: v.squash.interpolate({ inputRange: [-1, 1], outputRange: [0.88, 1.09] }) },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              // Turns go round the middle of the body, not the feet.
              transformOrigin: `50% ${(s.top + GROUND) / 4}%`,
              transform: [
                { rotate: turn(v.flip, [0, 1], [0, -360]) },
                { scaleX: v.twirl.interpolate({ inputRange: [0, 0.5, 1, 1.5, 2], outputRange: [1, -1, 1, -1, 1] }) },
              ],
            },
          ]}
        >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { transformOrigin: foot, transform: [{ scaleY: v.breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }] },
            ]}
          >
            <Layer style={{ transformOrigin: `50% ${(s.top + 5) / 2}%`, transform: [{ rotate: turn(v.sway, [-1, 1], [-9, 9]) }] }}>
              <Leaves s={s} color={color} hidden={cap || party} />
            </Layer>
            <Layer>
              <Body s={s} color={color} traits={traits} />
            </Layer>
            {limbs
              ? ([-1, 1] as const).map((side) => (
                  <Layer
                    key={side}
                    style={{
                      transformOrigin: shoulder(side),
                      transform: [{ rotate: turn(side === 1 ? v.swingR : v.swingL, [0, 1], [side * -16, side * -152]) }],
                    }}
                  >
                    <Arm s={s} color={color} side={side} pencil={side === 1 && traits.includes('maker')} />
                  </Layer>
                ))
              : null}
            {face === 'calm' || face === 'glad' ? (
              <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `50% ${s.eyeY / 2}%`, transform: [{ scaleY: v.blink }] }]}>
                <Layer>
                  <EyeWhites s={s} />
                </Layer>
                <Layer
                  style={{
                    transform: [
                      { translateX: v.lookX.interpolate({ inputRange: [-1, 1], outputRange: [-lookUnit, lookUnit] }) },
                      // While you focus it looks down, at its own work.
                      {
                        translateY: v.lookY.interpolate({
                          inputRange: [-1, 1],
                          outputRange: [-lookUnit, lookUnit].map((y) => y + (focusing ? lookUnit * 0.8 : 0)),
                        }),
                      },
                    ],
                  }}
                >
                  <Pupils s={s} />
                </Layer>
              </Animated.View>
            ) : (
              <Layer>
                <LineEyes s={s} up={face === 'joy'} />
              </Layer>
            )}
            <Layer>
              <FaceFront s={s} face={face} traits={traits} focusing={focusing} />
              <Hat s={s} cap={cap} party={party} />
            </Layer>
          </Animated.View>
        </Animated.View>
      </Animated.View>

      {limbs ? null : (
        <Layer>
          <Soil />
        </Layer>
      )}
      {face === 'asleep' ? (
        <Layer
          style={{
            opacity: v.breath.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 1 : 0.35, 1] }),
            transform: [{ translateY: v.breath.interpolate({ inputRange: [0, 1], outputRange: [size * 0.03, -size * 0.03] }) }],
          }}
        >
          <Zzz s={s} />
        </Layer>
      ) : null}
      {!reduced && act !== null && BURSTS.has(act) ? (
        <Layer
          style={{
            opacity: v.burst.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ scale: v.burst.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1.15] }) }],
          }}
        >
          <Burst hearts={act === 'giggle' || act === 'hug'} />
        </Layer>
      ) : null}
    </View>
  );
});

/** One full-size drawing that can move on its own. */
function Layer({ children, style }: { children: ReactNode; style?: Animated.WithAnimatedValue<ViewStyle> }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 200 200">
        {children}
      </Svg>
    </Animated.View>
  );
}
