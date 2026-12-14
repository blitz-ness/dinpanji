import { router } from 'expo-router';
import { lazy, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { logFor } from '@/core/habits/log';
import { AreaStrings } from '@/i18n/AreaStrings';
import { dailySummary } from '@/core/habits/stats';
import { strength } from '@/core/habits/strength';
import { useDayLogOn, useDayLogs, useHabits, useLogs, useToday } from '@/store/hooks';
import { Button, Card, Chevron, ProgressBar, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { minTouchTarget, space, type } from '@/ui/tokens';

const PatternsCard = lazy(() => import('@/ui/PatternsCard').then((m) => ({ default: m.PatternsCard })));

/** How it's going: the week and the last 30 days, patterns, habit strength and archived habits. The top half of the You tab. */
export function ProgressBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const habits = useHabits();
  const logs = useLogs();
  const today = useToday();
  const dayLogOn = useDayLogOn();
  const hasDayLogs = useDayLogs().length > 0;

  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const week = useMemo(() => dailySummary(active, logs, today, 7), [active, logs, today]);
  const month = useMemo(() => dailySummary(active, logs, today, 30), [active, logs, today]);
  const monthDone = month.reduce((s, d) => s + d.done, 0);
  const monthPlanned = month.reduce((s, d) => s + d.planned, 0);
  const weekDone = week.reduce((s, d) => s + d.done, 0);
  const weekPlanned = week.reduce((s, d) => s + d.planned, 0);
  const strengths = useMemo(
    () => active.map((h) => ({ habit: h, score: strength(h, logFor(logs, h.id), today) })).sort((a, b) => b.score - a.score),
    [active, logs, today],
  );

  return (
    <>
      {habits.length === 0 ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('stats.emptyBody')}</Text>
          <Button kind="primary" label={t('stats.start')} onPress={() => router.push('/habit/new')} />
        </Card>
      ) : null}

      <Card>
        <View style={styles.headline}>
          <View
            style={styles.headStat}
            accessible
            accessibilityLabel={`${t('stats.week')}: ${weekPlanned === 0 ? '–' : f.percent(weekDone / weekPlanned)}`}
          >
            <Text style={[type.display, { color: colors.accent }]}>{weekPlanned === 0 ? '–' : f.percent(weekDone / weekPlanned)}</Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('stats.week')}</Text>
          </View>
          <View
            style={styles.headStat}
            accessible
            accessibilityLabel={`${t('stats.month')}: ${monthPlanned === 0 ? '–' : f.percent(monthDone / monthPlanned)}`}
          >
            <Text style={[type.display, { color: colors.text }]}>{monthPlanned === 0 ? '–' : f.percent(monthDone / monthPlanned)}</Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('stats.month')}</Text>
          </View>
        </View>
        <View style={styles.bars}>
          {week.map((d) => {
            const value = d.planned === 0 ? 0 : d.done / d.planned;
            const isToday = d.day === today;
            return (
              <View
                key={d.day}
                style={styles.barColumn}
                accessible
                accessibilityLabel={t('stats.dayBar', { date: f.longDate(d.day), done: f.number(d.done), planned: f.number(d.planned) })}
              >
                <View style={styles.stemBox}>
                  <View
                    style={[
                      styles.bloom,
                      value >= 1
                        ? { backgroundColor: colors.accent }
                        : value > 0
                          ? { backgroundColor: colors.warmSoft, borderColor: colors.warm, borderWidth: 2 }
                          : { borderColor: colors.border, borderWidth: 2 },
                    ]}
                  />
                  <View
                    style={[
                      styles.stem,
                      { height: 12 + value * 60, backgroundColor: value > 0 ? colors.accent : colors.border, opacity: isToday ? 1 : 0.75 },
                    ]}
                  />
                </View>
                <View style={[styles.ground, { backgroundColor: colors.surfaceMuted }]} />
                <Text style={[type.caption, { color: isToday ? colors.text : colors.textMuted, fontWeight: isToday ? '700' : '400' }]}>
                  {f.weekdayName(new Date(`${d.day}T12:00:00`).getDay())}
                </Text>
              </View>
            );
          })}
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('stats.monthDetail', { done: f.number(monthDone), planned: f.number(monthPlanned) })}
        </Text>
      </Card>

      {dayLogOn || hasDayLogs ? (
        <>
          <SectionTitle>{t('stats.patterns')}</SectionTitle>
          <AreaStrings>
            <PatternsCard today={today} />
          </AreaStrings>
        </>
      ) : null}

      {strengths.length > 0 ? <SectionTitle>{t('stats.strengths')}</SectionTitle> : null}
      {strengths.length > 0 ? (
        <Card>
          {strengths.map(({ habit, score }) => (
            <Pressable
              key={habit.id}
              accessibilityRole="button"
              accessibilityLabel={t('stats.strengthRow', { name: habit.name, percent: f.percent(score) })}
              onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
              style={styles.strengthRow}
            >
              <View style={styles.strengthText}>
                <Text style={[type.bodyStrong, styles.grow, { color: colors.text }]} numberOfLines={1}>
                  {habit.emoji} {habit.name}
                </Text>
                <View style={styles.strengthEnd}>
                  <Text style={[type.bodyStrong, { color: colors.textMuted }]}>{f.percent(score)}</Text>
                  <Chevron color={colors.textMuted} />
                </View>
              </View>
              <ProgressBar value={score} label={habit.name} />
            </Pressable>
          ))}
        </Card>
      ) : null}

      {archived.length > 0 ? (
        <>
          <SectionTitle>{t('stats.archived')}</SectionTitle>
          <Card>
            {archived.map((habit) => (
              <Pressable
                key={habit.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
                style={styles.archivedRow}
              >
                <Text style={[type.body, { color: colors.text }]}>
                  {habit.emoji} {habit.name}
                </Text>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  headline: { flexDirection: 'row', gap: space.lg },
  headStat: { flex: 1, gap: 2 },
  bars: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  barColumn: { flex: 1, alignItems: 'center', gap: space.xs },
  stemBox: { height: 96, alignItems: 'center', justifyContent: 'flex-end' },
  bloom: { width: 18, height: 18, borderRadius: 9, marginBottom: -2 },
  stem: { width: 4, borderRadius: 2 },
  ground: { width: '100%', height: 6, borderRadius: 3 },
  strengthEnd: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  grow: { flex: 1 },
  strengthRow: { gap: space.xs, paddingVertical: space.xs, minHeight: minTouchTarget },
  strengthText: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  archivedRow: { minHeight: minTouchTarget, justifyContent: 'center' },
});
