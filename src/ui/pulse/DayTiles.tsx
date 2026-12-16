/**
 * Today's Charge, last night's sleep, resting heart rate and steps as small tiles at the top of
 * Trends, for the parts the phone has read and the person counts. They open the health page.
 */
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { sleepPart, STEP_GOAL } from '@/core/charge/charge';
import { parseCounts, type Count } from '@/core/charge/counts';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import { useDayLogs } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { useVitals } from '@/store/vitals';

import { useDuration, useFormat } from '../format';
import { Path, Svg } from '../pet/svg';
import { useColors, useElevation } from '../theme';
import { space } from '../tokens';
import { useCharge } from './useCharge';

const BOLT = 'M13 2L4.5 13.5H11L10 22l9-12h-6.5z';
const MOON = 'M15.5 3.2A9 9 0 1 0 20.8 15 7.5 7.5 0 0 1 15.5 3.2z';
const HEART = 'M12 21s-7.5-4.6-9.5-9.3C1 8 3.4 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.6 0 6 3.5 4.5 7.2C19.5 16.4 12 21 12 21z';
const STEPS =
  'M8.5 2C6.6 2 5.5 4.3 5.5 7c0 2.2.8 3.5 1 5.5h4c.3-2.4 1-3.6 1-5.8C11.5 4 10.4 2 8.5 2zM6.6 14h3.8v1.7a1.9 1.9 0 0 1-3.8 0zM15.5 8c-1.9 0-3 2.3-3 5 0 2.2.8 3.5 1 5.5h4c.3-2.4 1-3.6 1-5.8C18.5 10 17.4 8 15.5 8zM13.6 20h3.8v.2a1.9 1.9 0 0 1-3.8 0z';

export function DayTiles({ today }: { today: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  const colors = useColors();
  const raised = useElevation();
  const charge = useCharge(today);
  const need = sleepNeedFromText(useValue(VALUES.persona));
  const counts = parseCounts(useValue(VALUES.pulseCounts));
  const counted = (c: Count) => counts === null || counts.includes(c);
  const sleep = useDayLogs().find((d) => d.day === today)?.sleep ?? 0;
  const restingHr = useSignals().find((s) => s.day === today)?.restingHr ?? 0;
  const steps = useVitals().find((v) => v.day === today)?.steps ?? 0;

  const tiles = [
    charge && {
      key: 'charge',
      icon: BOLT,
      tint: colors.charge,
      value: f.number(charge.score),
      fill: charge.score / 100,
      label: `${t('pulse.charge', { score: f.number(charge.score) })}. ${t(`pulse.level.${charge.level}`)}`,
    },
    sleep > 0 &&
      counted('sleep') && {
        key: 'sleep',
        icon: MOON,
        tint: colors.charge,
        value: duration(sleep),
        fill: sleepPart(sleep, need) ?? 0,
        label: t('pulse.sleep', { time: duration(sleep) }),
      },
    restingHr > 0 &&
      counted('heart') && {
        key: 'heart',
        icon: HEART,
        tint: colors.heart,
        value: f.number(restingHr),
        fill: charge?.parts.find((p) => p.part === 'heart')?.value ?? null,
        label: t('pulse.restingHr', { bpm: f.number(restingHr) }),
      },
    steps > 0 &&
      counted('steps') && {
        key: 'steps',
        icon: STEPS,
        tint: colors.done,
        value: f.number(steps),
        fill: Math.min(1, steps / STEP_GOAL),
        label: t('pulse.steps', { steps: f.number(steps) }),
      },
  ].filter((x) => x !== null && x !== false);
  if (tiles.length === 0) return null;

  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => (
        <Pressable
          key={tile.key}
          accessibilityRole="button"
          accessibilityLabel={tile.label}
          accessibilityHint={t('pulse.statsHint')}
          onPress={() => router.push('/health')}
          style={[styles.tile, raised, { backgroundColor: colors.surface }]}
        >
          <View style={styles.top}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d={tile.icon} fill={tile.tint} />
            </Svg>
            <Text style={[styles.value, { color: colors.text }]}>{tile.value}</Text>
          </View>
          {tile.fill !== null ? (
            <View style={[styles.bar, { backgroundColor: colors.surfaceMuted }]}>
              <View style={[styles.bar, { width: `${Math.round(Math.max(0.04, tile.fill) * 100)}%`, backgroundColor: tile.tint }]} />
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: 76, minHeight: 72, borderRadius: 22, padding: space.md, justifyContent: 'space-between', gap: space.sm },
  top: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  value: { fontSize: 17, lineHeight: 22, fontWeight: '800', flexShrink: 1 },
  bar: { height: 6, borderRadius: 3 },
});
