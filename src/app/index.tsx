import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tapChange } from '@/core/habits/checkin';
import { isOverLimit } from '@/core/habits/habit';
import { activeDays } from '@/core/habits/log';
import { buildToday, type TodayItem } from '@/core/habits/today';
import { applyCheckIn } from '@/store/actions';
import { useAppStore, useCheckIns, useDeviceId, useHabitLimit, useHabits, useLogs, useToday, useWeekStart } from '@/store/hooks';
import { Button, Card, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { HabitRow } from '@/ui/HabitRow';
import { PetCard } from '@/ui/PetCard';
import { useColors } from '@/ui/theme';
import { minTouchTarget, radius, space, type } from '@/ui/tokens';

function HeaderLink({ label, href }: { label: string; href: '/stats' | '/settings' }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(href)}
      style={[styles.headerLink, { borderColor: colors.border }]}
    >
      <Text style={[type.caption, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export default function TodayScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const today = useToday();
  const weekStart = useWeekStart();
  const habits = useHabits();
  const logs = useLogs();
  const checkIns = useCheckIns();
  const limit = useHabitLimit();

  const view = useMemo(() => buildToday(habits, logs, today, weekStart), [habits, logs, today, weekStart]);
  const petDays = useMemo(() => activeDays(checkIns), [checkIns]);
  const activeCount = habits.filter((h) => !h.archived).length;

  const onTap = useCallback(
    (item: TodayItem) => applyCheckIn(store, item.habit.id, today, device, tapChange(item.habit, item.total), Date.now()),
    [store, today, device],
  );
  const onTiny = useCallback(
    (item: TodayItem) => applyCheckIn(store, item.habit.id, today, device, { type: 'tiny' }, Date.now()),
    [store, today, device],
  );

  const summary =
    view.dueCount === 0
      ? null
      : view.doneCount === view.dueCount
        ? t('today.allDone')
        : t('today.summary', { done: f.number(view.doneCount), total: f.number(view.dueCount) });

  return (
    <Screen
      right={
        <View style={styles.headerLinks}>
          <HeaderLink label={t('stats.title')} href="/stats" />
          <HeaderLink label={t('settings.title')} href="/settings" />
        </View>
      }
    >
      <View>
        <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
          {t('today.title')}
        </Text>
        <Text style={[type.body, { color: colors.textMuted }]}>{f.longDate(today)}</Text>
        {summary ? <Text style={[type.body, { color: colors.accent }]}>{summary}</Text> : null}
      </View>

      <PetCard activeDays={petDays} doneToday={view.doneCount > 0} />

      {activeCount === 0 ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('today.empty')}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('today.emptyHint')}</Text>
        </Card>
      ) : null}

      {view.sections.map((section) => (
        <View key={section.timeOfDay} style={styles.section}>
          <SectionTitle>{t(`time.${section.timeOfDay}`)}</SectionTitle>
          {section.items.map((item) => (
            <HabitRow key={item.habit.id} item={item} onTap={onTap} onTiny={onTiny} />
          ))}
        </View>
      ))}

      {view.later.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>{t('today.later')}</SectionTitle>
          {view.later.map((item) => (
            <HabitRow key={item.habit.id} item={item} onTap={onTap} onTiny={onTiny} />
          ))}
        </View>
      ) : null}

      {isOverLimit(activeCount, limit) ? (
        <Card muted>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {t('today.atLimit', { limit: f.number(limit) })}
          </Text>
        </Card>
      ) : (
        <Button kind="primary" label={t('today.newHabit')} onPress={() => router.push('/habit/new')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerLinks: { flexDirection: 'row', gap: space.sm },
  headerLink: {
    minHeight: minTouchTarget,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: radius.full,
    justifyContent: 'center',
  },
  section: { gap: space.sm },
});
