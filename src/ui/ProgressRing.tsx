import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Circle, Svg } from './pet/svg';
import { useColors } from './theme';

/** A ring that fills clockwise from the top as `value` goes from 0 to 1, with anything placed in its middle. */
export function ProgressRing({
  size,
  stroke,
  value,
  track,
  tint,
  children,
}: {
  size: number;
  stroke: number;
  value: number;
  track?: string;
  tint?: string;
  children?: ReactNode;
}) {
  const colors = useColors();
  const share = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const c = size / 2;
  const angle = 2 * Math.PI * share - Math.PI / 2;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={c} cy={c} r={r} stroke={track ?? colors.surfaceMuted} strokeWidth={stroke} fill="none" />
        {share > 0 ? (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={tint ?? colors.accent}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${length * share} ${length}`}
            rotation={-90}
            origin={`${c}, ${c}`}
            fill="none"
          />
        ) : null}
        {share > 0 && share < 1 && stroke >= 14 ? (
          <Circle cx={c + r * Math.cos(angle)} cy={c + r * Math.sin(angle)} r={stroke / 4} fill="#FFFFFF" />
        ) : null}
      </Svg>
      <View style={styles.center} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
