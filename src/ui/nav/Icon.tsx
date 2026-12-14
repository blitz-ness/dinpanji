import { memo } from 'react';
import { Circle, Ellipse, Path, Rect, Svg } from '../pet/svg';

/**
 * The drawn icon set for areas, tools and settings: 24-point line icons in the tab icons' style,
 * with a soft fill on the main shape. Each entry is a list of shapes; `s` is a stroked path,
 * `f` a softly filled path, and the rest are softly filled basic shapes or solid dots.
 * This file is only ever loaded through `nav/chunk.ts`, so it stays out of the web's first load.
 */
type Shape =
  | { s: string }
  | { f: string }
  | { c: [number, number, number]; dot?: boolean; line?: boolean }
  | { e: [number, number, number, number] }
  | { r: [number, number, number, number, number] };

const ICONS = {
  daylog: [
    { c: [12, 12, 9] },
    { c: [9, 10, 1.1], dot: true },
    { c: [15, 10, 1.1], dot: true },
    { s: 'M8.5 14.3c1 1.5 2.2 2.1 3.5 2.1s2.5-.6 3.5-2.1' },
  ],
  energy: [{ f: 'M13 3L5 13.5h6L10 21l8-10.5h-6z' }],
  calm: [{ s: 'M3 9h10.5a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7' }],
  stretch: [{ c: [12, 5, 2.1] }, { s: 'M4.5 9.5l7.5 1.8 7.5-1.8M12 11.3v5l-4 4.7M12 16.3l4 4.7' }],
  compass: [{ c: [12, 12, 9], line: true }, { f: 'M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z' }],
  plan: [{ s: 'M9.5 6H20M9.5 12H20M9.5 18H20M3.6 6l1.2 1.2L7 4.9M3.6 12l1.2 1.2L7 10.9' }, { c: [5.2, 18, 1.3], line: true }],
  body: [{ s: 'M6.5 7.5v9M17.5 7.5v9M3.5 10v4M20.5 10v4M6.5 12h11' }],
  attention: [{ s: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z' }, { c: [12, 12, 3] }],
  reflect: [{ f: 'M20 14.2A8.2 8.2 0 1 1 9.8 4 6.6 6.6 0 0 0 20 14.2z' }],
  people: [{ c: [9, 8, 3.2] }, { s: 'M3 19.5c0-3.4 2.7-5.6 6-5.6s6 2.2 6 5.6M16 5a3.2 3.2 0 0 1 0 6M17.6 14.2c2.1.7 3.4 2.6 3.4 5.3' }],
  reading: [{ f: 'M12 6.6C10 5.1 7 4.6 3.5 5.1v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5v-13C17 4.6 14 5.1 12 6.6z' }, { s: 'M12 6.6v13' }],
  money: [{ e: [12, 7, 7, 3] }, { s: 'M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5' }],
  balance: [{ s: 'M12 4v16M7.5 20h9M5.5 7h13' }, { f: 'M5.5 7L3 13.2a2.7 2.7 0 0 0 5 0zM18.5 7L16 13.2a2.7 2.7 0 0 0 5 0z' }],
  review: [{ r: [4, 5, 16, 15, 2.6] }, { s: 'M4 10h16M8 3v4M16 3v4M9 14.8l2 2 4-4' }],
  rest: [{ f: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14z' }, { s: 'M5 19l8.5-8.5' }],
  profile: [{ c: [12, 8, 3.6] }, { s: 'M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5' }],
  health: [{ f: 'M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z' }],
  paw: [{ e: [12, 15.8, 4.6, 3.6] }, { c: [6.3, 10.8, 1.7] }, { c: [10, 7, 1.7] }, { c: [14, 7, 1.7] }, { c: [17.7, 10.8, 1.7] }],
  sprout: [{ s: 'M12 21v-9' }, { f: 'M12 12c0-3.5-2.5-6-6.5-6 0 3.5 2.5 6 6.5 6zM12 14.5c0-3 2.2-5 6-5 0 3-2.2 5-6 5z' }],
  bolt: [{ c: [12, 12, 9], line: true }, { c: [12, 12, 4.5] }, { c: [12, 12, 1.2], dot: true }],
  data: [{ f: 'M7 18.5a4.2 4.2 0 0 1-.6-8.4 5.6 5.6 0 0 1 10.8-1.2A4.6 4.6 0 0 1 17 18.5z' }],
  help: [{ f: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z' }],
  globe: [{ c: [12, 12, 9] }, { s: 'M3 12h18M12 3c3.2 3.5 3.2 14.5 0 18M12 3c-3.2 3.5-3.2 14.5 0 18' }],
  focus: [{ c: [12, 13, 8] }, { s: 'M12 9v4l2.5 2M10 2.5h4' }],
  play: [{ f: 'M8.5 5.5v13l10.5-6.5z' }],
  check: [{ s: 'M5 12.5l4.5 4.5L19 7.5' }],
  plus: [{ s: 'M12 5v14M5 12h14' }],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

export const Icon = memo(function Icon({
  name,
  color,
  size = 24,
  bold = false,
}: {
  name: IconName;
  color: string;
  size?: number;
  bold?: boolean;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: bold ? 3 : 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  const soft = { ...stroke, fill: color, fillOpacity: 0.18 };
  const shapes: Shape[] = ICONS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {shapes.map((shape, i) => {
        if ('s' in shape) return <Path key={i} d={shape.s} {...stroke} />;
        if ('f' in shape) return <Path key={i} d={shape.f} {...soft} />;
        if ('e' in shape) return <Ellipse key={i} cx={shape.e[0]} cy={shape.e[1]} rx={shape.e[2]} ry={shape.e[3]} {...soft} />;
        if ('r' in shape)
          return <Rect key={i} x={shape.r[0]} y={shape.r[1]} width={shape.r[2]} height={shape.r[3]} rx={shape.r[4]} {...soft} />;
        const [cx, cy, r] = shape.c;
        if (shape.dot) return <Circle key={i} cx={cx} cy={cy} r={r} fill={color} />;
        return <Circle key={i} cx={cx} cy={cy} r={r} {...(shape.line ? stroke : soft)} />;
      })}
    </Svg>
  );
});
