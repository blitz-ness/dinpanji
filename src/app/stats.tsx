import { router } from 'expo-router';
import { lazy, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { logFor } from '@/core/habits/log';
import { AreaStrings } from '@/i18n/AreaStrings';
import { dailySummary } from '@/core/habits/stats';
import { strength } from '@/core/habits/strength';
import { useDayLogOn, useDayLogs, useHabits, useLogs, useToday } from '@/store/hooks';
import { Card, ProgressBar, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { minTouchTarget, space, type } from '@/ui/tokens';

const PatternsCard = lazy(() => import('@/ui/PatternsCard').then((m) => ({ default: m.PatternsCard })));

export default function StatsScreen() {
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
  const strengths = useMemo(
    () => active.map((h) => ({ habit: h, score: strength(h, logFor(logs, h.id), today) })).sort((a, b) => b.score - a.score),
    [active, logs, today],
  );

  return (
    <Screen back title={t('stats.title')}>
      <SectionTitle>{t('stats.week')}</SectionTitle>
      <Card>
        <View style={styles.bars}>
          {week.map((d) => {
            const value = d.planned === 0 ? 0 : d.done / d.planned;
            return (
              <View
                key={d.day}
                style={styles.barColumn}
                accessible
                accessibilityLabel={t('stats.dayBar', { date: f.longDate(d.day), done: f.number(d.done), planned: f.number(d.planned) })}
              >
                <View style={[styles.barTrack, { backgroundColor: colors.surfaceMuted }]}>
                  <View style={[styles.barFill, { height: `${value * 100}%`, backgroundColor: colors.accent }]} />
                </View>
                <Text style={[type.caption, { color: colors.textMuted }]}>{f.weekdayName(new Date(`${d.day}T12:00:00`).getDay())}</Text>
              </View>
            );
          })}
        </View>
      </Card>

      {dayLogOn || hasDayLogs ? (
        <>
          <SectionTitle>{t('stats.patterns')}</SectionTitle>
          <AreaStrings>
            <PatternsCard today={today} />
          </AreaStrings>
        </>
      ) : null}

      <SectionTitle>{t('stats.month')}</SectionTitle>
      <Card>
        <Text style={[type.title, { color: colors.text }]}>{monthPlanned === 0 ? '–' : f.percent(monthDone / monthPlanned)}</Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('stats.monthDetail', { done: f.number(monthDone), planned: f.number(monthPlanned) })}
        </Text>
      </Card>

      <SectionTitle>{t('stats.strengths')}</SectionTitle>
      <Card>
        {strengths.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{t('stats.none')}</Text> : null}
        {strengths.map(({ habit, score }) => (
          <Pressable
            key={habit.id}
            accessibilityRole="button"
            accessibilityLabel={t('stats.strengthRow', { name: habit.name, percent: f.percent(score) })}
            onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
            style={styles.strengthRow}
          >
            <View style={styles.strengthText}>
              <Text style={[type.body, { color: colors.text }]} numberOfLines={1}>
                {habit.emoji} {habit.name}
              </Text>
              <Text style={[type.body, { color: colors.textMuted }]}>{f.percent(score)}</Text>
            </View>
            <ProgressBar value={score} label={habit.name} />
          </Pressable>
        ))}
      </Card>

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
    </Screen>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  barColumn: { flex: 1, alignItems: 'center', gap: space.xs },
  barTrack: { width: '100%', height: 96, borderRadius: 6, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 6 },
  strengthRow: { gap: space.xs, paddingVertical: space.xs, minHeight: minTouchTarget },
  strengthText: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  archivedRow: { minHeight: minTouchTarget, justifyContent: 'center' },
});
