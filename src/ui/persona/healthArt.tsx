/** The drawings the health page is made of. All decorative: the words beside them say the figures. */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { weekDays } from '@/core/health/board';
import { dateOf } from '@/core/dates';

import { useFormat } from '../format';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';

export const HIDDEN: ViewProps = {
  importantForAccessibility: 'no-hide-descendants',
  accessibilityElementsHidden: true,
  'aria-hidden': true,
};

export interface Layer {
  values: readonly number[];
  color: string;
}

/** Seven bars, today last and at full strength, with the layers stacked. `goal` draws a line across. */
export function WeekBars({
  layers,
  height,
  track,
  goal,
  goalColor,
  gap = 8,
}: {
  layers: readonly Layer[];
  height: number;
  track: string;
  goal?: number;
  goalColor?: string;
  gap?: number;
}) {
  const totals = Array.from({ length: 7 }, (_, i) => layers.reduce((sum, l) => sum + (l.values[i] ?? 0), 0));
  const top = Math.max(1, goal ?? 0, ...totals);
  return (
    <View style={{ height }} {...HIDDEN}>
      <View style={[styles.bars, { gap }]}>
        {totals.map((total, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: track, opacity: i === 6 ? 1 : 0.62 }]}>
            <View style={[styles.stack, { height: `${(total / top) * 100}%` }]}>
              {layers.map((l, j) => (
                <View key={j} style={{ flexGrow: l.values[i] ?? 0, flexBasis: 0, backgroundColor: l.color }} />
              ))}
            </View>
          </View>
        ))}
      </View>
      {goal ? <View style={[styles.goal, { bottom: `${(goal / top) * 100}%`, borderColor: goalColor }]} /> : null}
    </View>
  );
}

/** The weekday names under seven bars. */
export function WeekNames({ today, color, gap = 8 }: { today: string; color: string; gap?: number }) {
  const f = useFormat();
  return (
    <View style={[styles.names, { gap }]} {...HIDDEN}>
      {weekDays(today).map((day) => (
        <Text key={day} numberOfLines={1} maxFontSizeMultiplier={1.2} style={[type.caption, styles.name, { color }]}>
          {f.weekdayName(dateOf(day).getDay())}
        </Text>
      ))}
    </View>
  );
}

export interface Range {
  low: number;
  high: number;
  /** A dot inside the range, or 0 for none. */
  mid: number;
}

/** A capsule for each day from its lowest to its highest reading, with the average as a dot. */
export function RangeBars({ days, height, color, dot }: { days: readonly Range[]; height: number; color: string; dot: string }) {
  const read = days.filter((d) => d.high > 0);
  const floor = Math.min(...read.map((d) => d.low)) - 5;
  const span = Math.max(...read.map((d) => d.high)) + 5 - floor;
  const at = (v: number) => `${((v - floor) / span) * 100}%` as const;
  return (
    <View style={[styles.ranges, { height }]} {...HIDDEN}>
      {days.map((d, i) => (
        <View key={i} style={styles.range}>
          {d.high > 0 ? (
            <>
              <View
                style={[
                  styles.capsule,
                  { backgroundColor: color, opacity: i === 6 ? 1 : 0.4, bottom: at(d.low), height: at(floor + d.high - d.low) },
                ]}
              />
              {d.mid > 0 ? <View style={[styles.dot, { backgroundColor: dot, bottom: at(d.mid) }]} /> : null}
            </>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** Today against the usual, which is the notch in the middle. `at` goes from 0 to 1. */
export function UsualGauge({ at, color, track, notch }: { at: number; color: string; track: string; notch: string }) {
  return (
    <View style={styles.gauge} {...HIDDEN}>
      <View style={[styles.line, { backgroundColor: track }]} />
      <View
        style={[styles.line, { backgroundColor: color, left: `${Math.min(at, 0.5) * 100}%`, right: `${(1 - Math.max(at, 0.5)) * 100}%` }]}
      />
      <View style={[styles.notch, { backgroundColor: notch }]} />
      <View style={[styles.knob, { backgroundColor: color, borderColor: notch, left: `${4 + at * 92}%` }]} />
    </View>
  );
}

/** A watch, a phone or a laptop with something on its screen. `fill` is how full the screen is, 0 to 1. */
export function Device({
  kind,
  fill,
  color,
  children,
}: {
  kind: 'watch' | 'phone' | 'laptop';
  fill: number;
  color: string;
  children: ReactNode;
}) {
  const screen = (
    <View style={[styles.screen, styles[kind]]}>
      <View style={[styles.fill, { backgroundColor: color, height: `${Math.max(0, Math.min(1, fill)) * 100}%` }]} />
      {children}
    </View>
  );
  if (kind === 'phone') return screen;
  if (kind === 'laptop')
    return (
      <View style={styles.center}>
        {screen}
        <View style={styles.base} />
      </View>
    );
  return (
    <View style={styles.center}>
      <View style={[styles.strap, styles.strapTop]} />
      {screen}
      <View style={[styles.strap, styles.strapEnd]} />
    </View>
  );
}

/** A coloured dot and what it stands for. */
export function Key({ color, label, text }: { color: string; label: string; text?: string }) {
  const colors = useColors();
  return (
    <View style={styles.key}>
      <View style={[styles.keyDot, { backgroundColor: color }]} />
      <Text style={[type.caption, { color: text ?? colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const SHELL = '#C9C2F2';

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  bars: { flex: 1, flexDirection: 'row' },
  bar: { flex: 1, borderRadius: radius.sm, overflow: 'hidden', justifyContent: 'flex-end' },
  stack: { width: '100%', borderRadius: radius.sm, overflow: 'hidden', flexDirection: 'column-reverse' },
  goal: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  names: { flexDirection: 'row' },
  // Wider than its bar, so a three-letter name fits on a narrow phone.
  name: { flex: 1, textAlign: 'center', marginHorizontal: -4 },
  ranges: { flexDirection: 'row', gap: space.sm },
  range: { flex: 1, alignItems: 'center' },
  capsule: { position: 'absolute', width: 16, minHeight: 16, borderRadius: radius.full },
  dot: { position: 'absolute', width: 8, height: 8, borderRadius: radius.full, marginBottom: -4 },
  gauge: { height: 24, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, height: 10, borderRadius: radius.full },
  notch: { position: 'absolute', left: '50%', marginLeft: -1.5, width: 3, height: 20, borderRadius: radius.full },
  knob: { position: 'absolute', width: 20, height: 20, marginLeft: -10, borderRadius: radius.full, borderWidth: 3 },
  screen: {
    borderWidth: 4,
    borderColor: SHELL,
    backgroundColor: '#0D0926',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  watch: { width: 72, height: 80, borderRadius: 24 },
  phone: { width: 70, height: 132, borderRadius: 18 },
  laptop: { width: 92, height: 68, borderRadius: 10, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  base: { width: 106, height: 9, backgroundColor: SHELL, borderBottomLeftRadius: 9, borderBottomRightRadius: 9 },
  strap: { width: 50, height: 24, backgroundColor: '#7D72C4' },
  strapTop: { borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  strapEnd: { borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  keyDot: { width: 10, height: 10, borderRadius: radius.full },
});
