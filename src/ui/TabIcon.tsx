import { memo } from 'react';
import { Circle, Ellipse, Path, Svg } from './pet/svg';

export type TabName = 'today' | 'garden' | 'you' | 'focus' | 'plus' | 'settings';

// The five petals of the garden flower, around its middle at (12, 9).
const PETALS = [
  [12, 4.7],
  [16.1, 7.7],
  [14.5, 12.5],
  [9.5, 12.5],
  [7.9, 7.7],
] as const;

/**
 * Small line icons for the tab bar and the round keys in a page's corner, drawn in code so no
 * icon font has to load. The rest of the icon set loads later, with the screens that show it
 * (`nav/Icon.tsx`).
 */
export const TabIcon = memo(function TabIcon({
  name,
  color,
  filled = false,
  size = 26,
}: {
  name: TabName;
  color: string;
  filled?: boolean;
  size?: number;
}) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const soft = { ...stroke, fill: filled ? color : 'none', fillOpacity: 0.18 };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'today' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...soft} />
          <Path d="M8 12.5l2.6 2.6L16 9.5" {...stroke} />
        </>
      ) : null}
      {name === 'garden' ? (
        <>
          <Path d="M12 14v7.5M12 19c1.6-2.6 4-3 6-2.4-.8 2.4-3.2 3.2-6 2.4z" {...stroke} />
          {PETALS.map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={2.7} {...soft} />
          ))}
          <Circle cx={12} cy={9} r={1.6} fill={color} />
        </>
      ) : null}
      {name === 'you' ? (
        <>
          <Ellipse cx={12} cy={14.5} rx={8} ry={6.8} {...soft} />
          <Path d="M12 7.7c-2.2-1.4-2.2-4 0-5.7 2.2 1.7 2.2 4.3 0 5.7zM10.2 16.6q1.8 1.5 3.6 0" {...stroke} />
          <Circle cx={9.2} cy={13.6} r={1.15} fill={color} />
          <Circle cx={14.8} cy={13.6} r={1.15} fill={color} />
        </>
      ) : null}
      {name === 'focus' ? (
        <>
          <Circle cx={12} cy={13} r={8} {...soft} />
          <Path d="M12 9v4l2.5 2M10 2.5h4" {...stroke} />
        </>
      ) : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...stroke} strokeWidth={2.4} /> : null}
      {name === 'settings' ? (
        <>
          <Path d="M4 7h10M18 7h2M4 17h2M10 17h10" {...stroke} />
          <Circle cx={16} cy={7} r={2.2} {...soft} />
          <Circle cx={8} cy={17} r={2.2} {...soft} />
        </>
      ) : null}
    </Svg>
  );
});
