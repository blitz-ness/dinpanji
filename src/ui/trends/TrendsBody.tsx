/**
 * The Trends tab: the habits rate for the week, month or year with the change
 * from the one before, bars for each day (or four weeks), the Charge as dots
 * under them with a crown on great days, and sleep, steps, resting heart rate
 * and weight against their 90-day average. See ADR 53.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { charge } from '@/core/charge/charge';
import { parseCounts } from '@/core/charge/counts';
import { addDays, type DayKey } from '@/core/dates';
import { dailySummary } from '@/core/habits/stats';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import { chargeDots, CROWN, habitBars, healthTrend, RANGE_DAYS, rangeRate, type HealthTrend, type TrendRange } from '@/core/trends/trends';
import { useDayLogs, useHabits, useLogs, useToday } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { useVitals } from '@/store/vitals';

import { Button, Card, Choice, Chevron, SectionTitle } from '../components';
import { useDuration, useFormat } from '../format';
import { Path, Svg } from '../pet/svg';
import { CountsCard } from '../pulse/Counts';
import { DayTiles } from '../pulse/DayTiles';
import { useColors } from '../theme';
import { minTouchTarget, radius, space, type } from '../tokens';

const BAR_HEIGHT = 96;
const DOT_STRIP = 36;

export function TrendsBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  const colors = useColors();
  const today = useToday();
  const habits = useHabits();
  const logs = useLogs();
  const dayLogs = useDayLogs();
  const signals = useSignals();
  const vitals = useVitals();
  const need = sleepNeedFromText(useValue(VALUES.persona));
  const [range, setRange] = useState<TrendRange>('week');
  const n = RANGE_DAYS[range];
  const savedCounts = useValue(VALUES.pulseCounts);
  const [countsOpen, setCountsOpen] = useState(false);

  const active = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const summary = useMemo(() => dailySummary(active, logs, today, 2 * n), [active, logs, today, n]);
  const bars = useMemo(() => habitBars(summary.slice(-n), range), [summary, n, range]);
  const rate = useMemo(() => rangeRate(summary, range), [summary, range]);
  const dots = useMemo(() => {
    const scores = Array.from({ length: n }, (_, i) => {
      const day = addDays(today, i - n + 1);
      return charge({ today: day, dayLogs, signals, vitals, sleepNeed: need })?.score ?? null;
    });
    return chargeDots(scores, range);
  }, [n, today, dayLogs, signals, vitals, need, range]);
  const hasCharge = dots.some((d) => d !== null);

  const health = useMemo(() => {
    const map = (pairs: [DayKey, number][]) => new Map(pairs);
    return [
      healthTrend('sleep', map(dayLogs.map((d) => [d.day, d.sleep])), today),
      healthTrend('steps', map(vitals.map((v) => [v.day, v.steps ?? 0])), today),
      healthTrend('restingHr', map(signals.map((s) => [s.day, s.restingHr])), today),
      healthTrend('weight', map(vitals.map((v) => [v.day, v.weight ?? 0])), today),
    ].filter((x): x is HealthTrend => x !== null);
  }, [dayLogs, vitals, signals, today]);

  const value = (h: HealthTrend, v: number) =>
    h.field === 'sleep'
      ? duration(Math.round(v))
      : h.field === 'weight'
        ? t('trendsBody.kg', { kg: f.number(Math.round(v * 10) / 10) })
        : f.number(Math.round(v));
  const changeText =
    rate.change === null
      ? null
      : t(rate.change >= 0 ? 'trendsBody.up' : 'trendsBody.down', {
          points: f.number(Math.abs(Math.round(rate.change * 100))),
          range: t(`trendsBody.last.${range}`),
        });

  return (
    <>
      <DayTiles today={today} />

      <Choice
        options={(['week', 'month', 'year'] as const).map((r) => ({ value: r, label: t(`trendsBody.range.${r}`) }))}
        value={range}
        onChange={setRange}
      />

      <Card>
        <View style={styles.headline}>
          <View style={[styles.dot, { backgroundColor: colors.done }]} />
          <Text style={[type.label, { color: colors.textMuted }]}>{t('trendsBody.habits')}</Text>
        </View>
        <Text style={[styles.big, { color: colors.text }]}>{rate.rate === null ? '–' : f.percent(rate.rate)}</Text>
        {changeText ? <Text style={[type.caption, { color: colors.textMuted }]}>{changeText}</Text> : null}

        <View style={styles.chart} accessible accessibilityLabel={t('trendsBody.chartLabel', { range: t(`trendsBody.range.${range}`) })}>
          {bars.map((bar, i) => {
            const share = bar.rate ?? 0;
            const score = dots[i] ?? null;
            const last = i === bars.length - 1;
            return (
              <View key={bar.day} style={styles.column}>
                <View
                  style={[
                    styles.track,
                    { height: BAR_HEIGHT, backgroundColor: colors.surfaceMuted },
                    range === 'month' ? styles.thin : null,
                  ]}
                >
                  <View
                    style={[
                      styles.fill,
                      {
                        height: Math.max(share > 0 ? 6 : 0, share * BAR_HEIGHT),
                        backgroundColor: colors.done,
                        opacity: last || share >= 1 ? 1 : 0.7,
                      },
                    ]}
                  />
                </View>
                {hasCharge ? (
                  <View style={{ height: DOT_STRIP, justifyContent: 'flex-end' }}>
                    {score !== null ? (
                      <View style={{ marginBottom: ((score / 100) * (DOT_STRIP - 12)) | 0, alignItems: 'center' }}>
                        {score >= CROWN ? (
                          <Svg width={12} height={10} viewBox="0 0 24 20">
                            <Path d="M2 18h20l-2-12-5 5-3-9-3 9-5-5z" fill={colors.warm} />
                          </Svg>
                        ) : (
                          <View style={[styles.chargeDot, { backgroundColor: colors.charge }]} />
                        )}
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {range === 'week' ? (
                  <Text style={[type.caption, { color: last ? colors.text : colors.textMuted, fontWeight: last ? '700' : '400' }]}>
                    {f.weekdayName(new Date(`${bar.day}T12:00:00`).getDay())}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
        {hasCharge ? (
          <View style={styles.headline}>
            <View style={[styles.dot, { backgroundColor: colors.charge }]} />
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('trendsBody.chargeKey')}</Text>
          </View>
        ) : null}
      </Card>

      {health.length > 0 ? (
        <>
          <SectionTitle>{t('trendsBody.health')}</SectionTitle>
          <Card>
            {health.map((h) => (
              <Pressable
                key={h.field}
                accessibilityRole="button"
                accessibilityLabel={t(`trendsBody.row.${h.direction}`, {
                  name: t(`trendsBody.field.${h.field}`),
                  value: value(h, h.recent),
                  usual: value(h, h.usual),
                })}
                onPress={() => router.push('/health')}
                style={styles.row}
              >
                <Text style={[type.body, styles.grow, { color: colors.text }]}>{t(`trendsBody.field.${h.field}`)}</Text>
                <View style={styles.rowEnd}>
                  <Text style={[type.bodyStrong, { color: colors.text }]}>{value(h, h.recent)}</Text>
                  <Arrow direction={h.direction} color={h.direction === 'flat' ? colors.textMuted : colors.accent} />
                  <Chevron color={colors.textMuted} />
                </View>
              </Pressable>
            ))}
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('trendsBody.healthNote')}</Text>
          </Card>
        </>
      ) : null}

      {countsOpen ? (
        <CountsCard initial={parseCounts(savedCounts)} onDone={() => setCountsOpen(false)} />
      ) : habits.length > 0 ? (
        <Button kind="quiet" label={t('counts.title')} onPress={() => setCountsOpen(true)} />
      ) : null}
    </>
  );
}

function Arrow({ direction, color }: { direction: 'up' | 'down' | 'flat'; color: string }) {
  const d = direction === 'up' ? 'M12 5l6 7h-4v7h-4v-7H6z' : direction === 'down' ? 'M12 19l-6-7h4V5h4v7h4z' : 'M5 10.5h14v3H5z';
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path d={d} fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  headline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  big: { fontSize: 48, lineHeight: 56, fontWeight: '700', fontVariant: ['tabular-nums'] },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginTop: space.sm },
  column: { flex: 1, alignItems: 'center', gap: space.xs },
  track: { width: '100%', maxWidth: 28, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  thin: { borderRadius: 3 },
  fill: { width: '100%', borderRadius: radius.sm },
  chargeDot: { width: 8, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: minTouchTarget },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  grow: { flex: 1 },
});
