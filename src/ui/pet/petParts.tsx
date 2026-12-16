/**
 * The pet's parts, each drawn in the same 200 by 200 box so they can be stacked in layers that
 * move on their own (see PetArt.tsx). Shapes only: no state and no motion.
 */
import type { PetColor, PetFace, PetTrait } from '@/core/pet';

import { petPalette as P } from '../tokens';
import { GROUND, type PetShape } from './petShape';
import { Circle, Ellipse, G, Line, Path, Rect, Text as SvgText } from './svg';

type Part = { s: PetShape; color: PetColor };

/** A soft bean: narrow at the head, round at the seat. */
function bean({ w, top }: PetShape, bottom: number): string {
  const h = bottom - top;
  const side = (d: 1 | -1) => ({
    head: `${100 + d * w * 0.62} ${top}`,
    cheek: `${100 + d * w * 0.94} ${top + h * 0.3}`,
    hip: `${100 + d * w} ${top + h * 0.62}`,
    seat: `${100 + d * w * 1.05} ${top + h * 0.9}`,
    foot: `${100 + d * w * 0.66} ${bottom}`,
  });
  const r = side(1);
  const l = side(-1);
  return `M100 ${top} C${r.head} ${r.cheek} ${r.hip} C${r.seat} ${r.foot} 100 ${bottom} C${l.foot} ${l.seat} ${l.hip} C${l.cheek} ${l.head} 100 ${top} Z`;
}

export function Body({ s, color, traits }: Part & { traits: PetTrait[] }) {
  const c = P[color];
  const { w, h, top } = s;
  if (s.stage === 'seed') {
    return (
      <G>
        <Path d={bean(s, GROUND - 4)} fill={c.shade} />
        <Path d={bean(s, GROUND - 11)} fill={c.body} />
        <Ellipse
          cx={100 - w * 0.42}
          cy={top + h * 0.5}
          rx={w * 0.13}
          ry={h * 0.2}
          fill={P.white}
          opacity={0.4}
          rotation={24}
          origin={`${100 - w * 0.42}, ${top + h * 0.5}`}
        />
      </G>
    );
  }
  const tall = s.stage === 'adult' || s.stage === 'sage';
  return (
    <G>
      {tall ? (
        <Path
          d={`M${100 + w * 0.7} ${GROUND - h * 0.35} Q${100 + w * 1.5} ${GROUND - h * 0.3} ${100 + w * 1.32} ${GROUND - h * 0.95} Q${100 + w * 1.05} ${GROUND - h * 0.75} ${100 + w * 0.7} ${GROUND - h * 0.7} Z`}
          fill={c.leaf}
        />
      ) : null}
      <Ellipse cx={100 - w * 0.42} cy={GROUND - 2} rx={w * 0.27} ry={w * 0.14} fill={c.shade} />
      <Ellipse cx={100 + w * 0.42} cy={GROUND - 2} rx={w * 0.27} ry={w * 0.14} fill={c.shade} />
      {/* The darker edge underneath is the same trick the app's keys use. */}
      <Path d={bean(s, GROUND - 3)} fill={c.shade} />
      <Path d={bean(s, GROUND - 10)} fill={c.body} />
      {s.stage === 'hatchling' ? null : <Ellipse cx={100} cy={top + h * 1.5} rx={w * 0.58} ry={h * 0.35} fill={c.belly} />}
      <Ellipse
        cx={100 - w * 0.55}
        cy={top + h * 0.36}
        rx={w * 0.1}
        ry={h * 0.15}
        fill={P.white}
        opacity={0.45}
        rotation={32}
        origin={`${100 - w * 0.55}, ${top + h * 0.36}`}
      />
      {traits.includes('carer') ? <Heart x={100} y={top + h * 1.5} size={w * 0.22} /> : null}
      {s.stage === 'hatchling' ? <Shell s={s} /> : null}
      {traits.includes('explorer') ? <Scarf s={s} /> : null}
    </G>
  );
}

/** The little heap of soil the seed sits in. It stays put while the seed hops. */
export function Soil() {
  return (
    <Path
      d={`M34 ${GROUND + 4} Q46 ${GROUND - 24} 72 ${GROUND - 16} Q100 ${GROUND - 30} 128 ${GROUND - 16} Q154 ${GROUND - 24} 166 ${GROUND + 4} Z`}
      fill={P.soil}
    />
  );
}

/** The lower half of the seed's shell, worn until it outgrows it. */
function Shell({ s: { w, h } }: { s: PetShape }) {
  const rim = GROUND - h * 0.62;
  const peak = rim - h * 0.2;
  const xs = [-1.12, -0.75, -0.37, 0, 0.37, 0.75, 1.12];
  const zigzag = xs.map((k, i) => `${i === 0 ? 'M' : 'L'}${100 + w * k} ${i % 2 === 0 ? rim : peak}`).join(' ');
  const cup = (bottom: number) =>
    `${zigzag} Q${100 + w * 1.06} ${bottom} 100 ${bottom} Q${100 - w * 1.06} ${bottom} ${100 - w * 1.12} ${rim} Z`;
  return (
    <G>
      <Path d={cup(GROUND + 5)} fill={P.shellShade} />
      <Path d={cup(GROUND - 3)} fill={P.shell} />
    </G>
  );
}

/** The leaves on its head: one as a hatchling, a pair from sprout, three from adult and a flower as a sage. */
export function Leaves({ s, color, hidden }: Part & { hidden: boolean }) {
  const fill = P[color].leaf;
  const y = s.top + 5;
  if (hidden) return null;
  if (s.stage === 'seed') {
    return (
      <G>
        <Path d={`M100 ${y} Q97 ${y - 16} 103 ${y - 26}`} stroke={fill} strokeWidth={6} fill="none" strokeLinecap="round" />
        <Leaf x={103} y={y - 24} size={20} angle={52} fill={fill} />
      </G>
    );
  }
  const size = s.w * (s.stage === 'hatchling' ? 0.42 : 0.5);
  const tall = s.stage === 'adult' || s.stage === 'sage';
  return (
    <G>
      {s.stage === 'hatchling' ? (
        <Leaf x={100} y={y} size={size} angle={14} fill={fill} />
      ) : (
        <G>
          <Leaf x={99} y={y} size={size} angle={-46} fill={fill} />
          <Leaf x={101} y={y} size={size} angle={46} fill={fill} />
        </G>
      )}
      {tall ? <Leaf x={100} y={y} size={size * 0.86} angle={0} fill={P[color].shade} /> : null}
      {s.stage === 'sage' ? <Flower x={100} y={y - size * 0.95} /> : null}
    </G>
  );
}

function Leaf({ x, y, size, angle, fill }: { x: number; y: number; size: number; angle: number; fill: string }) {
  return (
    <G rotation={angle} origin={`${x}, ${y}`}>
      <Path
        d={`M${x} ${y} C${x - size * 0.75} ${y - size * 0.4} ${x - size * 0.5} ${y - size * 1.1} ${x} ${y - size * 1.45} C${x + size * 0.5} ${y - size * 1.1} ${x + size * 0.75} ${y - size * 0.4} ${x} ${y} Z`}
        fill={fill}
      />
      <Line
        x1={x}
        y1={y - size * 0.15}
        x2={x}
        y2={y - size * 0.95}
        stroke={P.white}
        strokeOpacity={0.35}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </G>
  );
}

function Flower({ x, y }: { x: number; y: number }) {
  return (
    <G>
      {[0, 72, 144, 216, 288].map((a) => (
        <Circle key={a} cx={x + 8 * Math.cos((a * Math.PI) / 180)} cy={y + 8 * Math.sin((a * Math.PI) / 180)} r={6.5} fill={P.white} />
      ))}
      <Circle cx={x} cy={y} r={5.5} fill={P.gold} />
    </G>
  );
}

/** One arm, hanging from its shoulder; PetArt turns it around that point. */
export function Arm({ s, color, side, pencil }: Part & { side: 1 | -1; pencil: boolean }) {
  const x = 100 + side * s.w * 0.86;
  const len = s.h * 0.56;
  return (
    <G>
      {pencil ? (
        <G rotation={-18 * side} origin={`${x}, ${s.armY + len}`}>
          <Rect x={x - 4.5} y={s.armY + len - 14} width={9} height={34} fill={P.gold} />
          <Path d={`M${x - 4.5} ${s.armY + len + 20} L${x} ${s.armY + len + 30} L${x + 4.5} ${s.armY + len + 20} Z`} fill={P.shellShade} />
          <Rect x={x - 4.5} y={s.armY + len - 20} width={9} height={7} fill={P.cheek} />
        </G>
      ) : null}
      <Line x1={x} y1={s.armY} x2={x} y2={s.armY + len} stroke={P[color].shade} strokeWidth={s.w * 0.3} strokeLinecap="round" />
    </G>
  );
}

/** The whites of the eyes. The pupils are a layer of their own, so the pet can look around. */
export function EyeWhites({ s }: { s: PetShape }) {
  return (
    <G fill={P.white}>
      <Circle cx={100 - s.eyeGap} cy={s.eyeY} r={s.eyeR} />
      <Circle cx={100 + s.eyeGap} cy={s.eyeY} r={s.eyeR} />
    </G>
  );
}

export function Pupils({ s }: { s: PetShape }) {
  const r = s.eyeR * 0.66;
  return (
    <G>
      {[-1, 1].map((side) => {
        // A touch inwards, which makes the look friendlier.
        const x = 100 + side * (s.eyeGap - s.eyeR * 0.14);
        return (
          <G key={side}>
            <Circle cx={x} cy={s.eyeY} r={r} fill={P.ink} />
            <Circle cx={x + r * 0.32} cy={s.eyeY - r * 0.36} r={r * 0.34} fill={P.white} />
          </G>
        );
      })}
    </G>
  );
}

/** Eyes drawn as lines: turned up for joy, turned down for sleep and yawns. */
export function LineEyes({ s, up }: { s: PetShape; up: boolean }) {
  const r = s.eyeR * 0.85;
  const bend = up ? -r * 1.5 : r * 1.1;
  return (
    <G stroke={P.ink} strokeWidth={s.w * 0.085} fill="none" strokeLinecap="round">
      {[-1, 1].map((side) => {
        const x = 100 + side * s.eyeGap;
        const y = s.eyeY + (up ? r * 0.4 : 0);
        return <Path key={side} d={`M${x - r} ${y} Q${x} ${y + bend} ${x + r} ${y}`} />;
      })}
    </G>
  );
}

/** Cheeks, mouth and what it wears on its face. */
export function FaceFront({ s, face, traits, focusing }: { s: PetShape; face: PetFace; traits: PetTrait[]; focusing: boolean }) {
  const { w, mouthY: y } = s;
  const bright = face === 'joy' || face === 'glad';
  const m = w * (face === 'joy' ? 0.25 : 0.2);
  return (
    <G>
      {[-1, 1].map((side) => (
        <Ellipse
          key={side}
          cx={100 + side * (s.eyeGap + s.eyeR * 0.95)}
          cy={s.eyeY + s.eyeR * 1.15}
          rx={w * 0.12}
          ry={w * 0.08}
          fill={P.cheek}
          opacity={bright ? 0.95 : 0.6}
        />
      ))}
      {bright ? (
        <G>
          <Path
            d={`M${100 - m} ${y - 2} Q100 ${y - 5} ${100 + m} ${y - 2} Q${100 + m * 0.9} ${y + m * 1.15} 100 ${y + m * 1.15} Q${100 - m * 0.9} ${y + m * 1.15} ${100 - m} ${y - 2} Z`}
            fill={P.mouth}
          />
          <Ellipse cx={100} cy={y + m * 0.82} rx={m * 0.5} ry={m * 0.28} fill={P.cheek} />
        </G>
      ) : face === 'yawn' ? (
        <Ellipse cx={100} cy={y + w * 0.08} rx={w * 0.12} ry={w * 0.16} fill={P.mouth} />
      ) : face === 'asleep' ? (
        <Ellipse cx={100} cy={y + 2} rx={w * 0.06} ry={w * 0.05} fill={P.mouth} />
      ) : (
        <Path
          d={`M${100 - w * 0.15} ${y} Q100 ${y + w * 0.16} ${100 + w * 0.15} ${y}`}
          stroke={P.mouth}
          strokeWidth={w * 0.07}
          fill="none"
          strokeLinecap="round"
        />
      )}
      {traits.includes('mover') ? (
        <Path
          d={`M${100 - w * 0.68} ${s.top + s.h * 0.42} Q100 ${s.top + s.h * 0.26} ${100 + w * 0.68} ${s.top + s.h * 0.42}`}
          stroke={P.cheek}
          strokeWidth={w * 0.15}
          fill="none"
          strokeLinecap="round"
        />
      ) : null}
      {traits.includes('reader') ? <Glasses s={s} /> : null}
      {focusing ? <Headphones s={s} /> : null}
    </G>
  );
}

function Glasses({ s }: { s: PetShape }) {
  const r = s.eyeR * 1.2;
  return (
    <G stroke={P.ink} strokeWidth={4} fill="none">
      <Circle cx={100 - s.eyeGap} cy={s.eyeY} r={r} />
      <Circle cx={100 + s.eyeGap} cy={s.eyeY} r={r} />
      <Line x1={100 - s.eyeGap + r} y1={s.eyeY} x2={100 + s.eyeGap - r} y2={s.eyeY} />
    </G>
  );
}

function Headphones({ s }: { s: PetShape }) {
  const x = s.w * 0.84;
  return (
    <G>
      <Path
        d={`M${100 - x} ${s.eyeY} C${100 - x} ${s.top - 12} ${100 + x} ${s.top - 12} ${100 + x} ${s.eyeY}`}
        stroke={P.ink}
        strokeWidth={7}
        fill="none"
        strokeLinecap="round"
      />
      {[-1, 1].map((side) => (
        <Rect key={side} x={100 + side * x - 9} y={s.eyeY - 15} width={18} height={32} rx={9} fill={P.cheek} />
      ))}
    </G>
  );
}

/** Hats sit in front of the leaves. */
export function Hat({ s, cap, party }: { s: PetShape; cap: boolean; party: boolean }) {
  const y = s.top + 6;
  if (party) {
    const size = s.w * 0.62;
    return (
      <G rotation={-10} origin={`100, ${y}`}>
        <Path
          d={`M${100 - size * 0.5} ${y + 4} L100 ${y - size * 1.25} L${100 + size * 0.5} ${y + 4} Q100 ${y + 12} ${100 - size * 0.5} ${y + 4} Z`}
          fill={P.cheek}
        />
        <Line
          x1={100 - size * 0.3}
          y1={y - size * 0.3}
          x2={100 + size * 0.24}
          y2={y - size * 0.55}
          stroke={P.gold}
          strokeWidth={5}
          strokeLinecap="round"
        />
        <Circle cx={100} cy={y - size * 1.25} r={size * 0.18} fill={P.gold} />
      </G>
    );
  }
  if (!cap) return null;
  const size = s.w * 0.78;
  return (
    <G>
      <Path
        d={`M${100 - size * 0.5} ${y - 4} L${100 - size * 0.5} ${y + 10} Q100 ${y + 20} ${100 + size * 0.5} ${y + 10} L${100 + size * 0.5} ${y - 4} Z`}
        fill={P.ink}
      />
      <Path d={`M${100 - size} ${y - 6} L100 ${y - size * 0.45} L${100 + size} ${y - 6} L100 ${y + size * 0.26} Z`} fill={P.ink} />
      <Path
        d={`M100 ${y - 6} L${100 + size * 0.8} ${y - 3} L${100 + size * 0.8} ${y + 18}`}
        stroke={P.gold}
        strokeWidth={3.5}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </G>
  );
}

function Heart({ x, y, size }: { x: number; y: number; size: number }) {
  const z = size;
  return (
    <Path
      d={`M${x} ${y + z * 0.9} C${x - z * 1.6} ${y - z * 0.1} ${x - z * 0.7} ${y - z * 1.2} ${x} ${y - z * 0.35} C${x + z * 0.7} ${y - z * 1.2} ${x + z * 1.6} ${y - z * 0.1} ${x} ${y + z * 0.9} Z`}
      fill={P.cheek}
    />
  );
}

function Scarf({ s: { w, h, top } }: { s: PetShape }) {
  const y = top + h * 1.2;
  return (
    <G>
      <Rect x={100 + w * 0.3} y={y + 4} width={w * 0.24} height={h * 0.42} rx={w * 0.08} fill={P.cheek} />
      <Path
        d={`M${100 - w * 0.84} ${y - 2} Q100 ${y + h * 0.22} ${100 + w * 0.84} ${y - 2}`}
        stroke={P.cheek}
        strokeWidth={w * 0.2}
        fill="none"
        strokeLinecap="round"
      />
    </G>
  );
}

export function Glow({ s }: { s: PetShape }) {
  return <Circle cx={100} cy={GROUND - s.h} r={82} fill={P.glow} opacity={0.5} />;
}

export function Zzz({ s }: { s: PetShape }) {
  const x = 100 + s.w * 0.78;
  const y = s.top + 12;
  return (
    <G fill={P.ink} opacity={0.6}>
      <SvgText x={x} y={y} fontSize={18} fontWeight="bold">
        z
      </SvgText>
      <SvgText x={x + 13} y={y - 15} fontSize={24} fontWeight="bold">
        z
      </SvgText>
    </G>
  );
}

const BURST = [0, 45, 90, 135, 180, 225, 270, 315];

/** What flies out around it: hearts for a pat, bright dots and stars for a check-in. */
export function Burst({ hearts }: { hearts: boolean }) {
  const tints = [P.gold, P.cheek, P.sky.body, P.plum.body];
  return (
    <G>
      {BURST.map((a, i) => {
        const far = i % 2 === 0 ? 92 : 78;
        const x = 100 + far * Math.cos(((a - 22) * Math.PI) / 180);
        const y = 96 + far * 0.95 * Math.sin(((a - 22) * Math.PI) / 180);
        if (hearts) return <Heart key={a} x={x} y={y} size={i % 2 === 0 ? 9 : 6} />;
        return i % 2 === 0 ? (
          <Path
            key={a}
            d={`M${x} ${y - 10} L${x + 3} ${y - 3} L${x + 10} ${y} L${x + 3} ${y + 3} L${x} ${y + 10} L${x - 3} ${y + 3} L${x - 10} ${y} L${x - 3} ${y - 3} Z`}
            fill={tints[(i / 2) % 4]}
          />
        ) : (
          <Circle key={a} cx={x} cy={y} r={5} fill={tints[((i - 1) / 2 + 1) % 4]} />
        );
      })}
    </G>
  );
}
