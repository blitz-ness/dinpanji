import { router } from 'expo-router';
import { lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { aimFor, quarterKey } from '@/core/compass/compass';
import { tapChange } from '@/core/habits/checkin';
import { isOverLimit } from '@/core/habits/habit';
import { currentOneThing, reviewDue } from '@/core/habits/review';
import { buildToday, type TodayItem } from '@/core/habits/today';
import { currentOrNext } from '@/core/pause/pause';
import { AreaStrings } from '@/i18n/AreaStrings';
import { applyCheckIn } from '@/store/actions';
import { VALUES } from '@/store/rows';
import {
  useAppStore,
  useAims,
  useCompassOn,
  usePlanOn,
  useBodyOn,
  useAttentionOn,
  useReflectOn,
  useMoneyOn,
  useReadingOn,
  usePauses,
  usePeopleOn,
  useHour,
  useDayLogOn,
  useDeviceId,
  useHabitLimit,
  useHabits,
  useLogs,
  usePet,
  usePetSettings,
  useReviews,
  useToday,
  useWeekStart,
} from '@/store/hooks';
import { Button, Card, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { HabitRow } from '@/ui/HabitRow';
import { OneThingCard } from '@/ui/OneThingCard';
import { PetCard } from '@/ui/PetCard';
import { useColors } from '@/ui/theme';
import { minTouchTarget, radius, space, type } from '@/ui/tokens';
import { FocusCard } from '@/ui/focus/FocusCard';
import { UpdateBanner } from '@/ui/update/UpdateBanner';

// Optional areas load only once they are turned on, so the app stays quick for everyone else.
const DayLogCard = lazy(() => import('@/ui/DayLogCard').then((m) => ({ default: m.DayLogCard })));
const AttentionCard = lazy(() => import('@/ui/attention/AttentionCard').then((m) => ({ default: m.AttentionCard })));
const ReadingCard = lazy(() => import('@/ui/reading/ReadingCard').then((m) => ({ default: m.ReadingCard })));
const MoneyCard = lazy(() => import('@/ui/money/MoneyCard').then((m) => ({ default: m.MoneyCard })));
const ReflectCard = lazy(() => import('@/ui/reflect/ReflectCard').then((m) => ({ default: m.ReflectCard })));
const BodyCard = lazy(() => import('@/ui/body/BodyCard').then((m) => ({ default: m.BodyCard })));
const PauseCard = lazy(() => import('@/ui/pause/PauseCard').then((m) => ({ default: m.PauseCard })));
const PeopleCard = lazy(() => import('@/ui/people/PeopleCard').then((m) => ({ default: m.PeopleCard })));
const NotebookCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.NotebookCard })));
const ResetCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.ResetCard })));
const SlipCard = lazy(() => import('@/ui/predict/Hints').then((m) => ({ default: m.SlipCard })));
const PlanCard = lazy(() => import('@/ui/plan/PlanCard').then((m) => ({ default: m.PlanCard })));

function HeaderLink({ label, href }: { label: string; href: '/stats' | '/settings' | '/focus' | '/compass' }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(href)} style={[styles.headerLink, { borderColor: colors.border }]}>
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
  const limit = useHabitLimit();
  const pet = usePet();
  const petSettings = usePetSettings();
  const dayLogOn = useDayLogOn();
  const compassOn = useCompassOn();
  const planOn = usePlanOn();
  const predictOn = useValue(VALUES.predictOff) !== true;
  const bodyOn = useBodyOn();
  const attentionOn = useAttentionOn();
  const reflectOn = useReflectOn();
  const moneyOn = useMoneyOn();
  const readingOn = useReadingOn();
  const peopleOn = usePeopleOn();
  const pauses = usePauses();
  const season = useMemo(() => currentOrNext(pauses, today), [pauses, today]);
  const hour = useHour();
  const aims = useAims();
  const quarterAim = compassOn ? aimFor(aims, quarterKey(today)) : null;
  const reviews = useReviews();
  const due = useMemo(() => reviewDue(habits, reviews, today, weekStart), [habits, reviews, today, weekStart]);
  const oneThing = useMemo(() => currentOneThing(reviews, today, weekStart), [reviews, today, weekStart]);

  const view = useMemo(() => buildToday(habits, logs, today, weekStart), [habits, logs, today, weekStart]);

  // The pet hops each time another habit is finished today.
  const [celebrate, setCelebrate] = useState(0);
  const lastDone = useRef<number | null>(null);
  useEffect(() => {
    if (lastDone.current !== null && view.doneCount > lastDone.current) setCelebrate((n) => n + 1);
    lastDone.current = view.doneCount;
  }, [view.doneCount]);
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
          {compassOn ? <HeaderLink label={t('today.compass')} href="/compass" /> : null}
          <HeaderLink label={t('focus.title')} href="/focus" />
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

      <UpdateBanner />

      {season ? (
        <AreaStrings>
          <PauseCard pause={season} today={today} />
        </AreaStrings>
      ) : null}

      {dayLogOn ? (
        <AreaStrings>
          <DayLogCard key={today} today={today} />
        </AreaStrings>
      ) : null}

      {reflectOn ? (
        <AreaStrings>
          <NotebookCard today={today} />
        </AreaStrings>
      ) : null}

      <OneThingCard
        key={today}
        today={today}
        quarterAim={quarterAim && quarterAim.doneAt === 0 ? quarterAim.text : null}
        onDone={() => setCelebrate((n) => n + 1)}
      />

      {predictOn && activeCount > 0 ? (
        <AreaStrings>
          <SlipCard today={today} />
        </AreaStrings>
      ) : null}

      {planOn ? (
        <AreaStrings>
          <PlanCard today={today} />
        </AreaStrings>
      ) : null}

      {bodyOn ? (
        <AreaStrings>
          <BodyCard today={today} />
        </AreaStrings>
      ) : null}

      {attentionOn ? (
        <AreaStrings>
          <ResetCard today={today} />
          <AttentionCard today={today} />
        </AreaStrings>
      ) : null}

      <FocusCard />

      {peopleOn ? (
        <AreaStrings>
          <PeopleCard today={today} />
        </AreaStrings>
      ) : null}

      {readingOn ? (
        <AreaStrings>
          <ReadingCard today={today} />
        </AreaStrings>
      ) : null}

      {reflectOn && hour >= 18 ? (
        <AreaStrings>
          <ReflectCard today={today} />
        </AreaStrings>
      ) : null}

      {moneyOn ? (
        <AreaStrings>
          <MoneyCard today={today} />
        </AreaStrings>
      ) : null}

      {oneThing ? (
        <Card>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('review.oneThingLabel')}</Text>
          <Text style={[type.heading, { color: colors.text }]}>{oneThing}</Text>
        </Card>
      ) : null}

      {petSettings.hidden ? null : <PetCard pet={pet} settings={petSettings} celebrate={celebrate} />}

      {due ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('review.due')}</Text>
          <Button label={t('review.start')} onPress={() => router.push('/review')} />
        </Card>
      ) : null}

      {activeCount === 0 ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('today.empty')}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('today.emptyHint')}</Text>
          <Button kind="primary" label={t('today.setUp')} onPress={() => router.push('/profile')} />
          <Button kind="quiet" label={t('today.ownHabit')} onPress={() => router.push('/habit/new')} />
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
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('today.atLimit', { limit: f.number(limit) })}</Text>
        </Card>
      ) : (
        <Button kind="primary" label={t('today.newHabit')} onPress={() => router.push('/habit/new')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm },
  headerLink: {
    minHeight: minTouchTarget,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: radius.full,
    justifyContent: 'center',
  },
  section: { gap: space.sm },
});
