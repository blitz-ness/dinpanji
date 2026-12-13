import { memo } from 'react';
import { Circle, Path, Rect, Svg } from './pet/svg';

export type TabName = 'today' | 'focus' | 'stats' | 'settings';

/** Small line icons for the tab bar, drawn in code so no icon font has to load. */
export const TabIcon = memo(function TabIcon({ name, color, filled }: { name: TabName; color: string; filled: boolean }) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const fill = filled ? color : 'none';
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      {name === 'today' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} fill={fill} fillOpacity={0.18} />
          <Path d="M8 12.5l2.6 2.6L16 9.5" {...stroke} />
        </>
      ) : null}
      {name === 'focus' ? (
        <>
          <Circle cx={12} cy={13} r={8} {...stroke} fill={fill} fillOpacity={0.18} />
          <Path d="M12 9v4l2.5 2M10 2.5h4" {...stroke} />
        </>
      ) : null}
      {name === 'stats' ? (
        <>
          <Rect x={4} y={12} width={4} height={8} rx={1} {...stroke} fill={fill} fillOpacity={0.18} />
          <Rect x={10} y={7} width={4} height={13} rx={1} {...stroke} fill={fill} fillOpacity={0.18} />
          <Rect x={16} y={4} width={4} height={16} rx={1} {...stroke} fill={fill} fillOpacity={0.18} />
        </>
      ) : null}
      {name === 'settings' ? (
        <>
          <Path d="M4 7h10M18 7h2M4 17h2M10 17h10" {...stroke} />
          <Circle cx={16} cy={7} r={2.2} {...stroke} fill={fill} fillOpacity={0.18} />
          <Circle cx={8} cy={17} r={2.2} {...stroke} fill={fill} fillOpacity={0.18} />
        </>
      ) : null}
    </Svg>
  );
});
