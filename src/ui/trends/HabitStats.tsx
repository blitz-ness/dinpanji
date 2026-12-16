/** A habit's own figures: its strength over three months, the weekdays it lands on, its best run and its calendar. */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { addDays } from '@/core/dates';
import { logFor } from '@/core/habits/log';
import { bestDayPart, checkInTimes, completionRate, heatmap, totalDoneDays } from '@/core/habits/stats';
import { strengthTrend } from '@/core/habits/strength';
import type { Habit } from '@/core/habits/types';
import { longestRun, weekdayRates } from '@/core/trends/insights';
import { useCheckIns, useLogs, useToday, useWeekStart } from '@/store/hooks';

import { Card, SectionTitle } from '../components';
import { useFormat } from '../format';
import { Heatmap } from '../Heatmap';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';
import { Area } from './charts';
import { StatTile } from './Insights';

const WEEKS = 34;
const TREND_DAYS = 90;
const WEEKDAY_WEEKS = 12;
const BAR = 72;

export function HabitStats({ habit }: { habit: Habit }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const logs = useLogs();
  const checkIns = useCheckIns();
  const today = useToday();
  const weekStart = useWeekStart();
  const log = logFor(logs, habit.id);
  const data = useMemo(() => {
    const trend = strengthTrend(habit, log, today, TREND_DAYS).map((p) => p.score);
    return {
      trend,
      strength: trend.at(-1) ?? 0,
      week: completionRate(habit, log, addDays(today, -6), today, today),
      month: completionRate(habit, log, addDays(today, -29), today, today),
      total: totalDoneDays(habit, log),
      best: bestDayPart(checkInTimes(checkIns, habit.id)),
      run: longestRun(habit, log, today),
      weekdays: weekdayRates(habit, log, today, WEEKDAY_WEEKS),
      weeks: heatmap(habit, log, today, WEEKS, weekStart),
    };
  }, [habit, log, today, checkIns, weekStart]);
  const pct = (v: number | null) => (v === null ? '–' : f.percent(v));
  const days = Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);

  return (
    <>
      <SectionTitle info={t('detail.strengthHint')}>{t('detail.going')}</SectionTitle>
      <Card>
        <View style={styles.head} accessible>
          <Text style={[type.display, { color: colors.done }]}>{f.percent(data.strength)}</Text>
          <Text style={[type.body, { color: colors.textMuted }]}>{t('detail.strength')}</Text>
        </View>
        <Area values={data.trend} height={110} color={colors.done} floor={0} top={1} />
        <View style={styles.ends}>
          <Text style={[type.caption, { color: colors.textMuted }]}>{f.shortDate(addDays(today, 1 - data.trend.length))}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('detail.today')}</Text>
        </View>
      </Card>
      <View style={styles.tiles}>
        <StatTile label={t('detail.last7')} value={pct(data.week)} />
        <StatTile label={t('detail.last30')} value={pct(data.month)} />
        <StatTile label={t('detail.totalDays')} value={f.number(data.total)} />
        {data.run !== null ? <StatTile label={t('insights.longestRun')} value={f.number(data.run)} /> : null}
        {data.best ? <StatTile label={t('detail.bestTime')} value={t(`dayPart.${data.best}`)} /> : null}
      </View>

      {data.weekdays.some((r) => r !== null && r > 0) ? (
        <>
          <SectionTitle>{t('insights.weekdays')}</SectionTitle>
          <Card>
            <View style={styles.bars}>
              {days.map((d) => {
                const rate = data.weekdays[d] ?? null;
                return (
                  <View key={d} style={styles.column} accessible accessibilityLabel={`${f.weekdayName(d)}: ${pct(rate)}`}>
                    <Text style={[type.caption, styles.small, { color: colors.textMuted }]} numberOfLines={1}>
                      {pct(rate)}
                    </Text>
                    <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
                      <View style={{ height: (rate ?? 0) * BAR, backgroundColor: colors.done, borderRadius: radius.sm }} />
                    </View>
                    <Text style={[type.caption, styles.small, { color: colors.text }]} numberOfLines={1}>
                      {f.weekdayName(d)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('detail.calendar')}</SectionTitle>
      <Card>
        <Heatmap weeks={data.weeks} weekStart={weekStart} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  bars: { flexDirection: 'row', gap: space.xs },
  column: { flex: 1, alignItems: 'center', gap: space.xs },
  track: { width: '100%', maxWidth: 32, height: BAR, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  small: { fontSize: 12 },
});
