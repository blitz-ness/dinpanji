import { Text } from 'react-native';

import { Circle, Path, Rect, Svg } from '../pet/svg';
import { emblemPalette } from '../tokens';
import { drawingFor } from './emblems';

/** Loaded with import() by Emblem, so the drawings stay out of the web's first load. */
export default function EmblemArt({ emoji, size }: { emoji: string; size: number }) {
  const shapes = drawingFor(emoji);
  if (!shapes) return <Text style={{ fontSize: size * 0.8, lineHeight: size }}>{emoji}</Text>;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {shapes.map((s, i) => {
        const color = emblemPalette[s.c];
        if ('r' in s) return <Rect key={i} x={s.r[0]} y={s.r[1]} width={s.r[2]} height={s.r[3]} rx={s.r[4]} fill={color} />;
        const paint = s.w
          ? { fill: 'none', stroke: color, strokeWidth: s.w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
          : { fill: color };
        if ('o' in s) return <Circle key={i} cx={s.o[0]} cy={s.o[1]} r={s.o[2]} {...paint} />;
        return <Path key={i} d={s.d} {...paint} />;
      })}
    </Svg>
  );
}
