import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { MIN_LOGGED_DAYS, findPatterns, recentDays, type Pattern } from '@/core/patterns/patterns';
import { useDailies, useDayLogs, useFocusSessions, useHabits, useLogs } from '@/store/hooks';

import { Card } from './components';
import { useDuration, useFormat } from './format';
import { useColors } from './theme';
import { space, type } from './tokens';

function oneDecimal(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * The check-in over the last two weeks, and what tends to go with better
 * days. Worked out on the device each time the screen opens.
 */
export function PatternsCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const logs = useDayLogs();
  const habits = useHabits();
  const habitLogs = useLogs();
  const sessions = useFocusSessions();
  const dailies = useDailies();
  const durationText = useDuration();

  const days = useMemo(() => recentDays(logs, today), [logs, today]);
  const result = useMemo(() => {
    const focusByDay = new Map<DayKey, number>();
    for (const s of sessions) focusByDay.set(s.day, (focusByDay.get(s.day) ?? 0) + s.minutes);
    const oneThings = new Map(dailies.map((d) => [d.day, d.doneAt > 0]));
    return findPatterns({ logs, habits, habitLogs, focusByDay, oneThings, today });
  }, [logs, habits, habitLogs, sessions, dailies, today]);

  const factorText = (p: Pattern) => {
    switch (p.factor.kind) {
      case 'habit':
        return t('patterns.factor.habit', { name: p.factor.name });
      default:
        return t(`patterns.factor.${p.factor.kind}`);
    }
  };
  const line = (p: Pattern) => {
    const higher = p.withAvg > p.withoutAvg;
    if (p.outcome === 'focus') {
      return t(higher ? 'patterns.focusMore' : 'patterns.focusLess', {
        with: durationText(Math.round(p.withAvg)),
        without: durationText(Math.round(p.withoutAvg)),
      });
    }
    return t(`patterns.${p.outcome}.${higher ? 'higher' : 'lower'}`, {
      factor: factorText(p),
      with: f.number(oneDecimal(p.withAvg)),
      without: f.number(oneDecimal(p.withoutAvg)),
    });
  };

  const chart = (key: 'mood' | 'energy') => (
    <View style={styles.chartRow}>
      <Text style={[type.caption, styles.chartLabel, { color: colors.textMuted }]}>{t(`daylog.${key}Label`)}</Text>
      <View style={styles.bars}>
        {days.map((d) => (
          <View
            key={d.day}
            accessible
            accessibilityRole="image"
            accessibilityLabel={
              d[key] > 0
                ? t('patterns.dayBar', { date: f.longDate(d.day), label: t(`daylog.${key}Label`), n: f.number(d[key]) })
                : t('patterns.dayEmpty', { date: f.longDate(d.day) })
            }
            style={[styles.barTrack, { backgroundColor: colors.surfaceMuted }]}
          >
            {d[key] > 0 ? <View style={[styles.barFill, { height: `${(d[key] / 5) * 100}%`, backgroundColor: colors.accent }]} /> : null}
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('patterns.twoWeeks')}</Text>
      {chart('mood')}
      {chart('energy')}
      {result.patterns.length > 0 ? (
        <View style={styles.list}>
          {result.patterns.map((p) => (
            <Text
              key={`${p.outcome}:${p.factor.kind}:${p.factor.kind === 'habit' ? p.factor.habitId : ''}`}
              style={[type.body, { color: colors.text }]}
            >
              {`• ${line(p)}`}
            </Text>
          ))}
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('patterns.caveat')}</Text>
        </View>
      ) : result.loggedDays < MIN_LOGGED_DAYS ? (
        <Text style={[type.body, { color: colors.textMuted }]}>
          {t('patterns.waiting', { n: f.number(result.loggedDays), needed: f.number(MIN_LOGGED_DAYS) })}
        </Text>
      ) : (
        <Text style={[type.body, { color: colors.textMuted }]}>{t('patterns.none')}</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  chartLabel: { width: 56 },
  bars: { flex: 1, flexDirection: 'row', gap: 3 },
  barTrack: { flex: 1, height: 40, borderRadius: 4, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 4 },
  list: { gap: space.xs },
});
