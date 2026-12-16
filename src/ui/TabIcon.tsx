import { memo } from 'react';
import { Circle, Path, Svg } from './pet/svg';

export type TabName = 'today' | 'trends' | 'garden' | 'pet' | 'focus' | 'plus' | 'settings';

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
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M12 3a9 9 0 0 1 8.6 11.6" {...stroke} strokeWidth={3} />
          <Circle cx={12} cy={12} r={4.6} {...soft} />
        </>
      ) : null}
      {name === 'trends' ? (
        <>
          <Path d="M4 20h16" {...stroke} />
          <Path d="M6.5 16.5v-4M12 16.5V7M17.5 16.5v-7" {...stroke} strokeWidth={3} />
        </>
      ) : null}
      {name === 'garden' ? (
        <>
          <Path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h2A2.5 2.5 0 0 1 11 6.5v2A2.5 2.5 0 0 1 8.5 11h-2A2.5 2.5 0 0 1 4 8.5z" {...soft} />
          <Path d="M13 6.5A2.5 2.5 0 0 1 15.5 4h2A2.5 2.5 0 0 1 20 6.5v2a2.5 2.5 0 0 1-2.5 2.5h-2A2.5 2.5 0 0 1 13 8.5z" {...stroke} />
          <Path d="M4 15.5A2.5 2.5 0 0 1 6.5 13h2a2.5 2.5 0 0 1 2.5 2.5v2A2.5 2.5 0 0 1 8.5 20h-2A2.5 2.5 0 0 1 4 17.5z" {...stroke} />
          <Path d="M13 15.5a2.5 2.5 0 0 1 2.5-2.5h2a2.5 2.5 0 0 1 2.5 2.5v2a2.5 2.5 0 0 1-2.5 2.5h-2a2.5 2.5 0 0 1-2.5-2.5z" {...soft} />
        </>
      ) : null}
      {name === 'pet' ? (
        <>
          <Path d="M12 8.5c-4.8 0-8 3.200-8 7 0 3.400 3.300 5 8 5s8-1.6 8-5c0-3.8-3.200-7-8-7z" {...soft} />
          <Path d="M12 8.5V6.5c0-2.300 1.700-3.8 4.8-3.8 0 2.6-1.700 4-4.8 4" {...stroke} />
          <Path d="M9 14v.1M15 14v.1" {...stroke} strokeWidth={2.6} />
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
