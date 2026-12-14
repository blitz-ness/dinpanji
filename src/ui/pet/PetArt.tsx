/**
 * The pet, drawn in code as one vector creature. Stage sets its size and
 * shape, mood sets its face, and traits add accessories. As code it is
 * Apache-2.0 like the rest of `src/`. A Rive rig in `assets/pet/` (CC BY-SA 4.0)
 * can replace it later without touching the pet engine in `src/core/pet` (ADR 5).
 */
import { memo, useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { Circle, Ellipse, G, Line, Path, Rect, Svg, Text as SvgText } from './svg';

import type { PetColor, PetMood, PetStageId, PetTrait } from '@/core/pet';

import { useReducedMotion } from '../motion';
import { petPalette as P } from '../tokens';

export interface PetArtProps {
  stage: PetStageId;
  mood: PetMood;
  color: PetColor;
  traits: PetTrait[];
  size: number;
  /** Change this number to play a short celebration. */
  celebrate?: number;
}

const GROUND = 178;
const RADIUS: Record<PetStageId, number> = {
  seed: 0,
  hatchling: 34,
  sprout: 44,
  young: 54,
  adult: 62,
  sage: 64,
};

export const PetArt = memo(function PetArt({ stage, mood, color, traits, size, celebrate = 0 }: PetArtProps) {
  const reduced = useReducedMotion();
  const [breath] = useState(() => new Animated.Value(0));
  const [hop] = useState(() => new Animated.Value(0));
  const resting = mood === 'sleeping' || mood === 'napping' || mood === 'resting';

  useEffect(() => {
    if (reduced) {
      breath.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: resting ? 2400 : 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: resting ? 2400 : 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, reduced, resting]);

  useEffect(() => {
    if (!celebrate || reduced) return;
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 3, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [celebrate, hop, reduced]);

  const scaleY = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const translateY = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.12] });

  return (
    <Animated.View
      style={{ width: size, height: size, transform: [{ translateY }, { scaleY }] }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Ellipse cx={100} cy={GROUND + 6} rx={stage === 'seed' ? 50 : RADIUS[stage] * 0.95} ry={8} fill={P.ink} opacity={0.12} />
        {stage === 'seed' ? <Seed mood={mood} color={color} /> : <Creature stage={stage} mood={mood} color={color} traits={traits} />}
        {celebrate > 0 && !reduced ? <Sparkles /> : null}
      </Svg>
    </Animated.View>
  );
});

function Seed({ mood, color }: { mood: PetMood; color: PetColor }) {
  const c = P[color];
  const asleep = mood === 'sleeping' || mood === 'napping' || mood === 'resting';
  return (
    <G>
      <Path d="M48 182 Q100 136 152 182 Z" fill={P.soil} />
      <Ellipse cx={100} cy={150} rx={26} ry={30} fill={c.shade} />
      <Ellipse cx={93} cy={140} rx={8} ry={12} fill={c.body} opacity={0.7} />
      <Path d="M100 121 Q98 104 110 96" stroke={c.leaf} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M108 98 Q122 92 124 104 Q112 108 108 98 Z" fill={c.leaf} />
      <Eyes cx={100} cy={152} gap={9} r={3} closed={asleep} />
      {asleep ? <Zzz x={128} y={128} /> : null}
    </G>
  );
}

function Creature({ stage, mood, color, traits }: { stage: PetStageId; mood: PetMood; color: PetColor; traits: PetTrait[] }) {
  const c = P[color];
  const r = RADIUS[stage];
  const ry = r * 0.92;
  const cy = GROUND - ry;
  const top = cy - ry;
  const asleep = mood === 'sleeping' || mood === 'napping' || mood === 'resting';
  const big = stage === 'young' || stage === 'adult' || stage === 'sage';
  const has = (t: PetTrait) => traits.includes(t);

  return (
    <G>
      {stage === 'sage' || has('calm') ? <Circle cx={100} cy={cy} r={r * 1.45} fill={P.glow} opacity={0.45} /> : null}
      {/* Tail from the adult stage */}
      {stage === 'adult' || stage === 'sage' ? (
        <Path d={`M${100 + r * 0.8} ${cy + ry * 0.5} Q${100 + r * 1.35} ${cy + ry * 0.2} ${100 + r * 1.2} ${cy - ry * 0.2}`} stroke={c.shade} strokeWidth={10} fill="none" strokeLinecap="round" />
      ) : null}
      {/* Feet */}
      <Ellipse cx={100 - r * 0.45} cy={GROUND - 2} rx={r * 0.22} ry={r * 0.12} fill={c.shade} />
      <Ellipse cx={100 + r * 0.45} cy={GROUND - 2} rx={r * 0.22} ry={r * 0.12} fill={c.shade} />
      {/* Arms */}
      {big ? (
        <G>
          <Ellipse cx={100 - r * 0.95} cy={cy + ry * 0.2} rx={r * 0.14} ry={r * 0.24} fill={c.shade} rotation={20} origin={`${100 - r * 0.95}, ${cy + ry * 0.2}`} />
          <Ellipse cx={100 + r * 0.95} cy={cy + ry * 0.2} rx={r * 0.14} ry={r * 0.24} fill={c.shade} rotation={-20} origin={`${100 + r * 0.95}, ${cy + ry * 0.2}`} />
        </G>
      ) : null}
      {/* Body and belly */}
      <Ellipse cx={100} cy={cy} rx={r} ry={ry} fill={c.body} />
      <Ellipse cx={100} cy={cy + ry * 0.35} rx={r * 0.62} ry={ry * 0.5} fill={c.belly} />
      {/* Leaves on the head */}
      <Leaf x={100} y={top + 2} size={r * 0.42} angle={-20} fill={c.leaf} />
      {big ? <Leaf x={100} y={top + 2} size={r * 0.34} angle={35} fill={c.leaf} /> : null}
      {stage === 'sage' ? <Flower x={100 + r * 0.3} y={top + r * 0.1} /> : null}
      {/* Hatchlings still wear half their shell */}
      {stage === 'hatchling' ? (
        <Shell cx={100} cy={cy} r={r} ry={ry} />
      ) : null}
      {/* Face */}
      <Face cx={100} cy={cy - ry * 0.12} r={r} mood={mood} asleep={asleep} />
      {/* Traits */}
      {has('carer') ? <Heart x={100} y={cy + ry * 0.38} size={r * 0.18} /> : null}
      {has('explorer') ? <Scarf cx={100} cy={cy + ry * 0.08} r={r} fill={P.cheek} /> : null}
      {has('mover') ? <Rect x={100 - r * 0.78} y={top + ry * 0.32} width={r * 1.56} height={r * 0.13} rx={r * 0.06} fill={c.leaf} /> : null}
      {has('reader') ? <Glasses cx={100} cy={cy - ry * 0.12} r={r} /> : null}
      {has('maker') ? <Pencil x={100 + r * 0.72} y={cy - ry * 0.55} size={r * 0.6} /> : null}
      {has('learner') ? <Cap x={100} y={top + 4} size={r * 0.7} /> : null}
      {mood === 'welcomeBack' ? <PartyHat x={100 - r * 0.42} y={top + r * 0.12} size={r * 0.45} fill={P.cheek} /> : null}
      {asleep ? <Zzz x={100 + r * 0.85} y={top + 4} /> : null}
    </G>
  );
}

/** The lower half of an egg, with a zigzag rim. */
function Shell({ cx, cy, r, ry }: { cx: number; cy: number; r: number; ry: number }) {
  const rim = cy + ry * 0.05;
  const peak = cy - ry * 0.12;
  const xs = [-1.08, -0.7, -0.35, 0, 0.35, 0.7, 1.08];
  const zigzag = xs.map((k, i) => `${i === 0 ? 'M' : 'L'}${cx + r * k} ${i % 2 === 0 ? rim : peak}`).join(' ');
  const bottom = GROUND + 4;
  const d = `${zigzag} Q${cx + r * 1.1} ${bottom} ${cx} ${bottom} Q${cx - r * 1.1} ${bottom} ${cx - r * 1.08} ${rim} Z`;
  return <Path d={d} fill={P.shell} stroke={P.ink} strokeOpacity={0.15} strokeWidth={2} />;
}

function Face({ cx, cy, r, mood, asleep }: { cx: number; cy: number; r: number; mood: PetMood; asleep: boolean }) {
  const gap = r * 0.32;
  const mouthY = cy + r * 0.2;
  const w = r * 0.16;
  const glad = mood === 'happy' || mood === 'welcomeBack';
  return (
    <G>
      <Eyes cx={cx} cy={cy} gap={gap} r={r * 0.075} closed={asleep} />
      <Circle cx={cx - gap - r * 0.1} cy={cy + r * 0.16} r={r * 0.08} fill={P.cheek} opacity={glad ? 0.8 : 0.45} />
      <Circle cx={cx + gap + r * 0.1} cy={cy + r * 0.16} r={r * 0.08} fill={P.cheek} opacity={glad ? 0.8 : 0.45} />
      {asleep ? (
        <Ellipse cx={cx} cy={mouthY + 2} rx={r * 0.05} ry={r * 0.04} fill={P.ink} opacity={0.7} />
      ) : glad ? (
        <Path d={`M${cx - w} ${mouthY - 2} Q${cx} ${mouthY + w * 1.2} ${cx + w} ${mouthY - 2} Z`} fill={P.ink} />
      ) : (
        <Path d={`M${cx - w * 0.7} ${mouthY} Q${cx} ${mouthY + w * 0.6} ${cx + w * 0.7} ${mouthY}`} stroke={P.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
      )}
    </G>
  );
}

function Eyes({ cx, cy, gap, r, closed }: { cx: number; cy: number; gap: number; r: number; closed: boolean }) {
  if (closed) {
    return (
      <G>
        {[-1, 1].map((side) => (
          <Path
            key={side}
            d={`M${cx + side * gap - r * 1.3} ${cy} Q${cx + side * gap} ${cy + r * 1.3} ${cx + side * gap + r * 1.3} ${cy}`}
            stroke={P.ink}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
          />
        ))}
      </G>
    );
  }
  return (
    <G>
      {[-1, 1].map((side) => (
        <G key={side}>
          <Circle cx={cx + side * gap} cy={cy} r={r * 1.2} fill={P.ink} />
          <Circle cx={cx + side * gap + r * 0.4} cy={cy - r * 0.45} r={r * 0.4} fill="#FFFFFF" />
        </G>
      ))}
    </G>
  );
}

function Leaf({ x, y, size, angle, fill }: { x: number; y: number; size: number; angle: number; fill: string }) {
  return (
    <G rotation={angle} origin={`${x}, ${y}`}>
      <Path d={`M${x} ${y} Q${x - size * 0.6} ${y - size * 0.6} ${x} ${y - size * 1.4} Q${x + size * 0.6} ${y - size * 0.6} ${x} ${y} Z`} fill={fill} />
      <Line x1={x} y1={y} x2={x} y2={y - size * 1.1} stroke={P.ink} strokeOpacity={0.15} strokeWidth={2} />
    </G>
  );
}

function Flower({ x, y }: { x: number; y: number }) {
  return (
    <G>
      {[0, 72, 144, 216, 288].map((a) => (
        <Circle key={a} cx={x + 7 * Math.cos((a * Math.PI) / 180)} cy={y + 7 * Math.sin((a * Math.PI) / 180)} r={5} fill="#FFFFFF" />
      ))}
      <Circle cx={x} cy={y} r={4.5} fill={P.gold} />
    </G>
  );
}

function Glasses({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const gap = r * 0.32;
  const lens = r * 0.19;
  return (
    <G stroke={P.ink} strokeWidth={3} fill="#FFFFFF" fillOpacity={0.2}>
      <Circle cx={cx - gap} cy={cy} r={lens} />
      <Circle cx={cx + gap} cy={cy} r={lens} />
      <Line x1={cx - gap + lens} y1={cy} x2={cx + gap - lens} y2={cy} />
    </G>
  );
}

function Heart({ x, y, size }: { x: number; y: number; size: number }) {
  const s = size;
  return (
    <Path
      d={`M${x} ${y + s * 0.9} C${x - s * 1.6} ${y - s * 0.1} ${x - s * 0.7} ${y - s * 1.2} ${x} ${y - s * 0.35} C${x + s * 0.7} ${y - s * 1.2} ${x + s * 1.6} ${y - s * 0.1} ${x} ${y + s * 0.9} Z`}
      fill={P.cheek}
    />
  );
}

function Scarf({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  return (
    <G>
      <Path d={`M${cx - r * 0.72} ${cy} Q${cx} ${cy + r * 0.22} ${cx + r * 0.72} ${cy}`} stroke={fill} strokeWidth={r * 0.14} fill="none" strokeLinecap="round" />
      <Rect x={cx + r * 0.3} y={cy + r * 0.05} width={r * 0.14} height={r * 0.4} rx={r * 0.05} fill={fill} />
    </G>
  );
}

function Pencil({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <G rotation={35} origin={`${x}, ${y}`}>
      <Rect x={x - size * 0.09} y={y - size * 0.5} width={size * 0.18} height={size} fill={P.gold} />
      <Path d={`M${x - size * 0.09} ${y + size * 0.5} L${x} ${y + size * 0.72} L${x + size * 0.09} ${y + size * 0.5} Z`} fill={P.shell} />
      <Rect x={x - size * 0.09} y={y - size * 0.62} width={size * 0.18} height={size * 0.12} fill={P.cheek} />
    </G>
  );
}

function Cap({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <G>
      <Rect x={x - size * 0.32} y={y - size * 0.05} width={size * 0.64} height={size * 0.22} fill={P.ink} />
      <Path d={`M${x - size} ${y - size * 0.05} L${x} ${y - size * 0.4} L${x + size} ${y - size * 0.05} L${x} ${y + size * 0.28} Z`} fill={P.ink} />
      <Line x1={x + size * 0.1} y1={y - size * 0.05} x2={x + size * 0.75} y2={y + size * 0.35} stroke={P.gold} strokeWidth={3} />
    </G>
  );
}

function PartyHat({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) {
  return (
    <G rotation={-18} origin={`${x}, ${y}`}>
      <Path d={`M${x - size * 0.4} ${y} L${x} ${y - size * 1.2} L${x + size * 0.4} ${y} Z`} fill={fill} />
      <Circle cx={x} cy={y - size * 1.2} r={size * 0.14} fill={P.gold} />
      <Line x1={x - size * 0.25} y1={y - size * 0.4} x2={x + size * 0.22} y2={y - size * 0.55} stroke={P.gold} strokeWidth={3} />
    </G>
  );
}

function Zzz({ x, y }: { x: number; y: number }) {
  return (
    <G fill={P.ink} opacity={0.55}>
      <SvgText x={x} y={y} fontSize={14} fontWeight="bold">
        z
      </SvgText>
      <SvgText x={x + 10} y={y - 12} fontSize={18} fontWeight="bold">
        z
      </SvgText>
    </G>
  );
}

function Sparkles() {
  return (
    <G fill={P.gold}>
      {[
        [40, 60, 7],
        [160, 50, 9],
        [30, 130, 5],
        [170, 120, 6],
      ].map(([x, y, s]) => (
        <Path
          key={`${x}-${y}`}
          d={`M${x} ${y! - s!} L${x! + s! * 0.3} ${y! - s! * 0.3} L${x! + s!} ${y} L${x! + s! * 0.3} ${y! + s! * 0.3} L${x} ${y! + s!} L${x! - s! * 0.3} ${y! + s! * 0.3} L${x! - s!} ${y} L${x! - s! * 0.3} ${y! - s! * 0.3} Z`}
        />
      ))}
    </G>
  );
}
