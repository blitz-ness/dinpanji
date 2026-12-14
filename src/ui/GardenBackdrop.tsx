import { memo } from 'react';

import { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Svg } from './pet/svg';
import { useColors } from './theme';
import { palette, petPalette as P } from './tokens';

/** Where the sprouts stand, either side of the pet, and the order they fill from the outside in. */
const SLOTS = [30, 328, 70, 288, 110, 248];
const PETALS = ['#FFFFFF', '#FFC7BD', '#FFE38A'];

function Flower({ x, color, stem }: { x: number; color: string; stem: string }) {
  const y = 106;
  return (
    <G>
      <Path d={`M${x} 138 Q${x - 4} 122 ${x} ${y}`} stroke={stem} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Ellipse cx={x + 6} cy={124} rx={6} ry={3.2} fill={stem} rotation={-30} origin={`${x + 6}, 124`} />
      {[0, 72, 144, 216, 288].map((a) => (
        <Circle key={a} cx={x + 7 * Math.sin((a * Math.PI) / 180)} cy={y - 7 * Math.cos((a * Math.PI) / 180)} r={5.4} fill={color} />
      ))}
      <Circle cx={x} cy={y} r={4.6} fill={P.gold} />
    </G>
  );
}

function Sprout({ x, color }: { x: number; color: string }) {
  return (
    <G opacity={0.9}>
      <Line x1={x} y1={138} x2={x} y2={127} stroke={color} strokeWidth={3} strokeLinecap="round" />
      <Ellipse cx={x - 5} cy={126} rx={5} ry={3} fill={color} rotation={-25} origin={`${x - 5}, 126`} />
      <Ellipse cx={x + 5} cy={126} rx={5} ry={3} fill={color} rotation={25} origin={`${x + 5}, 126`} />
    </G>
  );
}

/**
 * The garden behind the pet on Today: sky, sun or moon, two hills, and one sprout for each habit
 * due today (up to six), which flowers as the day's share gets done. Decoration only, so it is
 * hidden from screen readers and loads after the rest of Today.
 */
export const GardenBackdrop = memo(function GardenBackdrop({ due, share }: { due: number; share: number }) {
  const colors = useColors();
  const night = colors === palette.dark;
  const n = Math.min(due, 6);
  const blooms = Math.round(share * n);
  const stem = night ? '#5FA36F' : '#4E8A3A';
  const slots = SLOTS.slice(0, n).map((x, i) => ({ x, bloom: i < blooms, i }));
  return (
    <Svg width="100%" height={176} viewBox="0 0 358 176" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.sky1} />
          <Stop offset="1" stopColor={colors.sky2} />
        </LinearGradient>
      </Defs>
      <Rect width={358} height={176} fill="url(#sky)" />
      {night ? (
        <G>
          {[
            [40, 30],
            [90, 54],
            [150, 22],
            [230, 40],
            [250, 18],
            [330, 70],
            [20, 80],
          ].map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={1.4} fill="#FFF6D8" opacity={0.8} />
          ))}
          <Circle cx={306} cy={42} r={17} fill={colors.warm} />
          <Circle cx={298} cy={37} r={15} fill={colors.sky1} />
        </G>
      ) : (
        <G>
          <Circle cx={306} cy={44} r={34} fill={P.gold} opacity={0.25} />
          <Circle cx={306} cy={44} r={20} fill={P.gold} />
          <Ellipse cx={232} cy={30} rx={22} ry={8} fill="#FFFFFF" opacity={0.85} />
          <Ellipse cx={246} cy={24} rx={13} ry={8} fill="#FFFFFF" opacity={0.85} />
        </G>
      )}
      <Path d="M0 114 Q70 78 150 110 T358 96 V176 H0 Z" fill={colors.hill1} />
      <Path d="M0 134 Q110 114 200 130 T358 126 V176 H0 Z" fill={colors.hill2} />
      {slots.map((s) =>
        s.bloom ? <Flower key={s.x} x={s.x} color={PETALS[s.i % 3]!} stem={stem} /> : <Sprout key={s.x} x={s.x} color={stem} />,
      )}
    </Svg>
  );
});
