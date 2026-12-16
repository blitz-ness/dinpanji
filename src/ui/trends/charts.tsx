import { View } from 'react-native';

import { Path, Svg } from '../pet/svg';

/**
 * A filled line, oldest on the left. `floor` and `top` are the values at the bottom and the top; without
 * them the line uses its full height. Decorative: say the figures beside it.
 */
export function Area({
  values,
  height,
  color,
  width = '100%',
  floor = Math.min(...values),
  top = Math.max(...values),
}: {
  values: readonly number[];
  height: number;
  color: string;
  width?: number | '100%';
  floor?: number;
  top?: number;
}) {
  if (values.length < 2) return <View style={{ width, height }} />;
  // A little room keeps the stroke inside; a flat line runs through the middle.
  const y = (v: number) => 95 - (top > floor ? (v - floor) / (top - floor) : 0.5) * 90;
  const line = values.map((v, i) => `${((i / (values.length - 1)) * 100).toFixed(2)} ${y(v).toFixed(2)}`).join('L');
  return (
    <View style={{ width, height }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Path d={`M${line}L100 100L0 100Z`} fill={color} fillOpacity={0.18} />
        <Path d={`M${line}`} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </Svg>
    </View>
  );
}
