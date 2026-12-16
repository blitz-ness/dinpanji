/**
 * The planet itself, seen from the side, with today's habits standing on it. The next one is
 * brought beside the pet; a finished one grows from a seedling into a tree. The turn and the
 * growing wait until a celebration has closed, so they are always seen.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { spotsFor, turnTo } from '@/core/world/planet';

import { Emblem } from '../icons/Emblem';
import { useCheering, useReducedMotion } from '../motion';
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

export function Planet({
  plants,
  nextId,
  radius: r,
  onTurn,
}: {
  plants: Plant[];
  nextId: string | null;
  radius: number;
  onTurn: () => void;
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
  const turned = useRef(onTurn);
  useEffect(() => {
    turned.current = onTurn;
  });
  useEffect(() => {
    if (target === undefined) return;
    const to = turnTo(now.current, target, STOP);
    if (Math.abs(to - now.current) < 0.5) return;
    now.current = to;
    if (reduced) {
      turn.setValue(to);
      return;
    }
    const roll = Animated.timing(turn, {
      toValue: to,
      duration: 1000,
      delay: 450,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    const walk = setTimeout(() => turned.current(), 450);
    roll.start();
    return () => clearTimeout(walk);
  }, [target, reduced, turn]);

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
          const plant = drawn.plants.find((p) => p.id === spot.id)!;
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
