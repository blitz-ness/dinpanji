/** The cards under the Trends chart: highlights, when things get done, every habit's change and the last months day by day. */
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { addDays, type DayKey } from '@/core/dates';
import { logFor, type HabitLog } from '@/core/habits/log';
import { dailySummary, DAY_PARTS, type DaySummary } from '@/core/habits/stats';
import { strengthTrend } from '@/core/habits/strength';
import type { Habit } from '@/core/habits/types';
import { dayMap, habitChanges, highlights, rhythmGrid } from '@/core/trends/insights';
import { RANGE_DAYS, type TrendRange } from '@/core/trends/trends';
import { useCheckIns, useWeekStart } from '@/store/hooks';

import { Card, Chevron, SectionTitle } from '../components';
import { useFormat } from '../format';
import { Heatmap } from '../Heatmap';
import { EmblemText } from '../icons/Emblem';
import { useColors } from '../theme';
import { minTouchTarget, radius, space, type } from '../tokens';
import { Area } from './charts';

const MAP_WEEKS = 34;
const SPARK_DAYS = 60;
export const NARROW = 360;

export function StatTile({ value, label }: { value: string; label: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.tile, { backgroundColor: colors.surface }]}>
      <Text style={[type.title, { color: colors.text }]}>{value}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

export function Highlights({ days }: { days: readonly DaySummary[] }) {
  const { t } = useTranslation();
  const f = useFormat();
  const h = useMemo(() => highlights(days), [days]);
  if (h.done === 0) return null;
  return (
    <View style={styles.tiles}>
      <StatTile value={f.number(h.done)} label={t('insights.done')} />
      <StatTile value={f.number(h.fullDays)} label={t('insights.fullDays')} />
      <StatTile value={f.number(h.bestRun)} label={t('insights.bestRun')} />
      <StatTile value={h.bestWeekday === null ? '–' : f.weekdayName(h.bestWeekday)} label={t('insights.bestWeekday')} />
    </View>
  );
}

/** Four parts of the day by seven weekdays; the deeper the green, the more got done then. */
export function Rhythm({ today, range }: { today: DayKey; range: TrendRange }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const checkIns = useCheckIns();
  const weekStart = useWeekStart();
  const grid = useMemo(() => rhythmGrid(checkIns, addDays(today, 1 - RANGE_DAYS[range]), today), [checkIns, today, range]);
  const most = Math.max(...grid.flat());
  if (most === 0) return null;
  const row = grid.findIndex((r) => r.includes(most));
  const days = Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
  const busiest = t('insights.busiest', {
    day: f.weekdayName(grid[row]!.indexOf(most)),
    part: t(`dayPart.${DAY_PARTS[row]!}`).toLowerCase(),
  });
  return (
    <>
      <SectionTitle>{t('insights.rhythm')}</SectionTitle>
      <Card>
        <Text style={[type.bodyStrong, { color: colors.text }]}>{busiest}</Text>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden style={styles.grid}>
          {grid.map((cells, r) => (
            <View key={DAY_PARTS[r]} style={styles.gridRow}>
              <Text style={[type.caption, styles.part, { color: colors.textMuted }]} numberOfLines={1}>
                {t(`dayPart.${DAY_PARTS[r]!}`)}
              </Text>
              {days.map((d) => (
                <View key={d} style={[styles.cell, { backgroundColor: colors.surfaceMuted }]}>
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: colors.done, opacity: cells[d] ? 0.2 + 0.8 * (cells[d]! / most) : 0 },
                    ]}
                  />
                </View>
              ))}
            </View>
          ))}
          <View style={styles.gridRow}>
            <View style={styles.part} />
            {days.map((d) => (
              <Text key={d} style={[type.caption, styles.day, { color: colors.textMuted }]} numberOfLines={1}>
                {f.weekdayName(d)}
              </Text>
            ))}
          </View>
        </View>
      </Card>
    </>
  );
}

/** Each habit's rate for the range, how it moved and the last two months of its strength. The strongest comes first. */
export function HabitRows({
  habits,
  logs,
  today,
  range,
}: {
  habits: readonly Habit[];
  logs: Map<string, HabitLog>;
  today: DayKey;
  range: TrendRange;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  // The name matters more than the line where there's no room for both.
  const narrow = useWindowDimensions().width < NARROW;
  const rows = useMemo(
    () =>
      habitChanges(habits, logs, today, RANGE_DAYS[range])
        .map((r) => ({ ...r, trend: strengthTrend(r.habit, logFor(logs, r.habit.id), today, SPARK_DAYS).map((p) => p.score) }))
        .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1)),
    [habits, logs, today, range],
  );
  if (rows.length === 0) return null;
  return (
    <>
      <SectionTitle info={t('insights.habitsInfo')}>{t('insights.habits')}</SectionTitle>
      <Card>
        {rows.map(({ habit, rate, change, trend }) => {
          const points = change === null ? 0 : Math.round(change * 100);
          const percent = rate === null ? '–' : f.percent(rate);
          const moved = points === 0 ? '' : t(points > 0 ? 'insights.up' : 'insights.down', { points: f.number(Math.abs(points)) });
          return (
            <Pressable
              key={habit.id}
              accessibilityRole="button"
              accessibilityLabel={[habit.name, percent, moved].filter(Boolean).join(', ')}
              onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
              style={({ pressed }) => [styles.habit, { opacity: pressed ? 0.5 : 1 }]}
            >
              <View style={styles.grow}>
                <EmblemText emoji={habit.emoji} style={[type.bodyStrong, { color: colors.text }]} lines={3}>
                  {habit.name}
                </EmblemText>
              </View>
              {narrow ? null : <Area values={trend} width={56} height={30} color={colors.done} floor={0} top={1} />}
              <View style={styles.figures}>
                <Text style={[type.bodyStrong, { color: colors.text }]}>{percent}</Text>
                {moved ? <Text style={[type.caption, { color: points > 0 ? colors.done : colors.textMuted }]}>{moved}</Text> : null}
              </View>
              <Chevron color={colors.control} size={17} />
            </Pressable>
          );
        })}
      </Card>
    </>
  );
}

/** The last months, one square a day. */
export function DayMap({ habits, logs, today }: { habits: Habit[]; logs: Map<string, HabitLog>; today: DayKey }) {
  const { t } = useTranslation();
  const weekStart = useWeekStart();
  const weeks = useMemo(
    () => dayMap(dailySummary(habits, logs, today, MAP_WEEKS * 7), today, MAP_WEEKS, weekStart),
    [habits, logs, today, weekStart],
  );
  if (habits.length === 0) return null;
  return (
    <>
      <SectionTitle>{t('insights.map')}</SectionTitle>
      <Card>
        <Heatmap weeks={weeks} weekStart={weekStart} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '40%', borderRadius: radius.lg, padding: space.lg, gap: 2 },
  grid: { gap: space.xs },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  part: { width: 76 },
  cell: { flex: 1, height: 28, borderRadius: 8, overflow: 'hidden' },
  day: { flex: 1, textAlign: 'center', fontSize: 12 },
  habit: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: minTouchTarget, paddingVertical: space.xs },
  figures: { width: 66, alignItems: 'flex-end' },
  grow: { flex: 1 },
});
