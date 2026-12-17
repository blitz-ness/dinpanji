/**
 * The planet itself, seen from the side, with today's habits standing on it. The next one is
 * brought beside the pet; a finished one grows from a seedling into a tree. The turn and the
 * growing wait until a celebration has closed, so they are always seen. A sideways swipe spins it
 * to another habit.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type GestureResponderHandlers } from 'react-native';

import { settle, spotsFor, turnTo } from '@/core/world/planet';

import { Emblem } from '../icons/Emblem';
import { tick, useCheering, useReducedMotion } from '../motion';
import { Circle, Ellipse, G, Path, Svg } from '../pet/svg';
import { world } from '../tokens';

export interface Plant {
  id: string;
  emoji: string;
  done: boolean;
}

/** Degrees from the top where the next habit stops, to the right of the pet. */
const STOP = 17;
export const PET_ANGLE = -13;

/** How far ahead a flick carries, in milliseconds at the speed the finger left. */
const COAST = 140;

/**
 * The planet's turning: by itself when the next habit changes, and under the finger when the
 * person spins it. Spread `handlers` on whatever should catch the swipe.
 */
export function useSpin({
  plants,
  nextId,
  radius: r,
  canSpin,
  onTurn,
  onPick,
}: {
  plants: Plant[];
  nextId: string | null;
  radius: number;
  canSpin: boolean;
  onTurn: () => void;
  onPick: (id: string) => void;
}) {
  const cheering = useCheering();
  const reduced = useReducedMotion();
  // What is drawn holds still under a celebration, then catches up in one go.
  const [drawn, setDrawn] = useState({ plants, nextId });
  if (!cheering && (drawn.plants !== plants || drawn.nextId !== nextId)) setDrawn({ plants, nextId });

  const spots = spotsFor(
    drawn.plants.map((p) => p.id),
    drawn.nextId,
  );
  const target = spots.find((s) => s.id === drawn.nextId)?.angle;
  const [turn] = useState(() => new Animated.Value(target === undefined ? 0 : STOP - target));
  const now = useRef(target === undefined ? 0 : STOP - target);
  // Where a spin by hand is to settle, so it keeps going the way it was spun.
  const spun = useRef<number | null>(null);
  const held = useRef(drawn.plants);
  const turned = useRef(onTurn);
  useEffect(() => {
    turned.current = onTurn;
  });

  useEffect(() => {
    // Nothing got done, so there is no celebration to wait for: the person chose another habit.
    const chosen = held.current === drawn.plants;
    held.current = drawn.plants;
    if (target === undefined) return;
    const to = spun.current ?? turnTo(now.current, target, STOP);
    const byHand = spun.current !== null;
    spun.current = null;
    if (!byHand && Math.abs(to - now.current) < 0.5) return;
    now.current = to;
    if (reduced) {
      turn.setValue(to);
      return;
    }
    const wait = chosen ? 0 : 450;
    const roll = Animated.timing(turn, {
      toValue: to,
      duration: byHand ? 420 : chosen ? 600 : 1000,
      delay: wait,
      easing: byHand ? Easing.out(Easing.cubic) : Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    const walk = setTimeout(() => turned.current(), wait);
    roll.start();
    return () => clearTimeout(walk);
  }, [target, drawn.plants, reduced, turn]);

  // The finger: where it came down, and where it was a moment ago for its speed.
  const finger = useRef({ x: 0, y: 0, lastX: 0, lastAt: 0, speed: 0 });
  const degrees = (length: number) => ((length / r) * 180) / Math.PI;
  const back = () => Animated.spring(turn, { toValue: now.current, friction: 7, tension: 60, useNativeDriver: true }).start();
  const handlers: GestureResponderHandlers = {
    onStartShouldSetResponderCapture: ({ nativeEvent: e }) => {
      finger.current = { x: e.pageX, y: e.pageY, lastX: e.pageX, lastAt: e.timestamp, speed: 0 };
      return false;
    },
    // Only a clearly sideways move, so the page still scrolls and the buttons still press.
    onMoveShouldSetResponderCapture: ({ nativeEvent: e }) => {
      const dx = Math.abs(e.pageX - finger.current.x);
      return canSpin && dx > 10 && dx > Math.abs(e.pageY - finger.current.y) * 1.5;
    },
    // True keeps Android's scrolling from taking the swipe over.
    onResponderGrant: () => true,
    onResponderTerminationRequest: () => false,
    onResponderMove: ({ nativeEvent: e }) => {
      const f = finger.current;
      if (e.timestamp > f.lastAt) f.speed = (e.pageX - f.lastX) / (e.timestamp - f.lastAt);
      f.lastX = e.pageX;
      f.lastAt = e.timestamp;
      turn.setValue(now.current + degrees(e.pageX - f.x));
    },
    onResponderRelease: ({ nativeEvent: e }) => {
      const f = finger.current;
      // A finger that stopped before it left doesn't flick.
      const speed = e.timestamp - f.lastAt > 80 ? 0 : f.speed;
      const open = new Set(drawn.plants.filter((p) => !p.done).map((p) => p.id));
      const end = drawn.nextId === null ? null : settle(spots, open, drawn.nextId, degrees(e.pageX - f.x + speed * COAST));
      if (!end) {
        back();
        return;
      }
      spun.current = now.current + end.turn;
      tick();
      onPick(end.id);
    },
    onResponderTerminate: back,
  };

  return { spots, plants: drawn.plants, turn, reduced, handlers };
}

export function Planet({ spin, radius: r }: { spin: Omit<ReturnType<typeof useSpin>, 'handlers'>; radius: number }) {
  const { spots, plants, turn, reduced } = spin;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      <View style={[styles.air, { left: -34, top: -34, right: -34, bottom: -34, borderRadius: r + 34 }]} />
      <View style={[styles.air, { left: -72, top: -72, right: -72, bottom: -72, borderRadius: r + 72 }]} />
      <Animated.View
        style={{
          width: r * 2,
          height: r * 2,
          transform: [{ rotate: turn.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }],
        }}
      >
        {spots.map((spot) => {
          const plant = plants.find((p) => p.id === spot.id)!;
          return (
            <View
              key={spot.id}
              style={[styles.spot, { left: r, top: r, transform: [{ rotate: `${spot.angle}deg` }, { translateY: -r + 3 }] }]}
            >
              <Growing plant={plant} reduced={reduced} crown={world.crowns[hash(spot.id) % world.crowns.length]!} />
            </View>
          );
        })}
        <Globe />
      </Animated.View>
    </View>
  );
}

/** The same colour for a habit's tree every day. */
function hash(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

const BOX_W = 112;
const BOX_H = 140;

function Growing({ plant, reduced, crown }: { plant: Plant; reduced: boolean; crown: string }) {
  const [scale] = useState(() => new Animated.Value(1));
  const was = useRef(plant.done);
  useEffect(() => {
    const grew = plant.done && !was.current;
    was.current = plant.done;
    if (!grew || reduced) return;
    scale.setValue(0);
    Animated.spring(scale, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
  }, [plant.done, reduced, scale]);
  return (
    <Animated.View style={[styles.plant, { transform: [{ scale }] }]}>
      <Svg width={BOX_W} height={BOX_H} viewBox={`0 0 ${BOX_W} ${BOX_H}`}>
        {plant.done ? (
          <G>
            <Path d="M49 138q4-34 2-58h10q-2 24 2 58z" fill={world.trunk} />
            <Path d="M53 106L35 88M59 110l18-18" stroke={world.trunk} strokeWidth={6} strokeLinecap="round" fill="none" />
            <Circle cx={56} cy={46} r={38} fill={crown} />
            <Circle cx={25} cy={69} r={23} fill={crown} />
            <Circle cx={87} cy={69} r={23} fill={crown} />
            <Circle cx={56} cy={56} r={25} fill="#FFFDF4" />
          </G>
        ) : (
          <G>
            <Ellipse cx={56} cy={137} rx={21} ry={7} fill={world.shade} />
            <Path d="M56 136v-14" stroke={world.bud} strokeWidth={4} strokeLinecap="round" fill="none" />
            <Path d="M56 124q-12-2-13-13 12 0 13 13zM56 124q12-2 13-13-12 0-13 13z" fill={world.bud} />
            <Circle cx={56} cy={78} r={26} fill="#FFFFFF" />
          </G>
        )}
      </Svg>
      <View style={[styles.sign, { top: plant.done ? 38 : 60 }]}>
        <Emblem emoji={plant.emoji} size={36} />
      </View>
    </Animated.View>
  );
}

const TUFTS = Array.from({ length: 36 }, (_, i) => i * 10 + 4);

function Globe() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.globe]}>
      <Svg width="100%" height="100%" viewBox="-230 -230 460 460">
        {TUFTS.map((a, i) => (
          <G key={a} rotation={a} origin="0, 0">
            <Path d={`M-6 -213l2-${8 + (i % 3) * 3} 3 6 3-${9 + (i % 4) * 2} 3 12z`} fill={world.patch} />
          </G>
        ))}
        <Circle cx={0} cy={0} r={215} fill={world.ground} />
        <Ellipse cx={-100} cy={-112} rx={46} ry={26} fill={world.patch} rotation={-38} origin="-100, -112" />
        <Ellipse cx={82} cy={-62} rx={58} ry={32} fill={world.patch} rotation={24} origin="82, -62" />
        <Ellipse cx={-40} cy={56} rx={68} ry={36} fill={world.patch} />
        <Ellipse cx={136} cy={70} rx={32} ry={48} fill={world.patch} />
        <Ellipse cx={-150} cy={26} rx={26} ry={42} fill={world.patch} />
        <Ellipse cx={52} cy={156} rx={54} ry={22} fill={world.patch} />
        <Ellipse cx={-8} cy={-152} rx={40} ry={16} fill={world.water} />
        <Ellipse cx={128} cy={-118} rx={24} ry={15} fill={world.water} rotation={42} origin="128, -118" />
        <Ellipse cx={-112} cy={128} rx={30} ry={16} fill={world.water} rotation={40} origin="-112, 128" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  air: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.08)' },
  // No size of its own, so it turns around the planet's middle.
  spot: { position: 'absolute', width: 0, height: 0 },
  plant: { position: 'absolute', left: -BOX_W / 2, top: -BOX_H, width: BOX_W, height: BOX_H, transformOrigin: 'bottom' },
  sign: { position: 'absolute', left: BOX_W / 2 - 18 },
  // The drawing is a little bigger than the planet, for the grass around it.
  globe: { left: '-3.49%', top: '-3.49%', right: '-3.49%', bottom: '-3.49%' },
});
