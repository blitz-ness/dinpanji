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
  useAdhdOn,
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
  useCalmOn,
  useEnergyOn,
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
import { HabitRow, TimeIcon } from '@/ui/HabitRow';
import { OneThingCard } from '@/ui/OneThingCard';
import { TodayHero } from '@/ui/TodayHero';
import { useColors } from '@/ui/theme';
import { minTouchTarget, radius, space, type } from '@/ui/tokens';
import { FocusCard } from '@/ui/focus/FocusCard';
import { UpdateBanner } from '@/ui/update/UpdateBanner';

// Optional areas load only once they are turned on, so the app stays quick for everyone else.
const DayLogCard = lazy(() => import('@/ui/DayLogCard').then((m) => ({ default: m.DayLogCard })));
const AttentionCard = lazy(() => import('@/ui/attention/area').then((m) => ({ default: m.AttentionCard })));
const ReadingCard = lazy(() => import('@/ui/reading/area').then((m) => ({ default: m.ReadingCard })));
const MoneyCard = lazy(() => import('@/ui/money/area').then((m) => ({ default: m.MoneyCard })));
const ReflectCard = lazy(() => import('@/ui/reflect/area').then((m) => ({ default: m.ReflectCard })));
const EnergyCard = lazy(() => import('@/ui/energy/area').then((m) => ({ default: m.EnergyCard })));
const CalmCard = lazy(() => import('@/ui/calm/area').then((m) => ({ default: m.CalmCard })));
const BodyCard = lazy(() => import('@/ui/body/area').then((m) => ({ default: m.BodyCard })));
const PauseCard = lazy(() => import('@/ui/pause/area').then((m) => ({ default: m.PauseCard })));
const PeopleCard = lazy(() => import('@/ui/people/PeopleCard').then((m) => ({ default: m.PeopleCard })));
const NotebookCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.NotebookCard })));
const ResetCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.ResetCard })));
const SlipCard = lazy(() => import('@/ui/predict/Hints').then((m) => ({ default: m.SlipCard })));
const PlanCard = lazy(() => import('@/ui/plan/area').then((m) => ({ default: m.PlanCard })));
const BalanceCard = lazy(() => import('@/ui/balance/area').then((m) => ({ default: m.BalanceCard })));
const NowCard = lazy(() => import('@/ui/adhd/area').then((m) => ({ default: m.NowCard })));

function HeaderLink({ label, href }: { label: string; href: '/compass' }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(href)} style={[styles.headerLink, { borderColor: colors.control }]}>
      <Text style={[type.label, { color: colors.text }]}>{label}</Text>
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
  const energyOn = useEnergyOn();
  const calmOn = useCalmOn();
  const compassOn = useCompassOn();
  const planOn = usePlanOn();
  const predictOn = useValue(VALUES.predictOff) !== true;
  const bodyOn = useBodyOn();
  const attentionOn = useAttentionOn();
  const reflectOn = useReflectOn();
  const moneyOn = useMoneyOn();
  const readingOn = useReadingOn();
  const peopleOn = usePeopleOn();
  const adhdOn = useAdhdOn();
  const balanceOn = useValue(VALUES.balanceOn) === true;
  // With focus support on, the full list and the extra cards wait behind a tap.
  const [showList, setShowList] = useState(false);
  const [showMore, setShowMore] = useState(false);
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

  const hasMore =
    dayLogOn ||
    energyOn ||
    calmOn ||
    reflectOn ||
    planOn ||
    bodyOn ||
    attentionOn ||
    peopleOn ||
    readingOn ||
    moneyOn ||
    balanceOn ||
    oneThing !== null;
  const listShown = !adhdOn || showList;
  const moreShown = !adhdOn || showMore;

  return (
    <Screen
      large
      right={
        <View style={styles.headerRow}>
          {compassOn ? <HeaderLink label={t('today.compass')} href="/compass" /> : null}
          {activeCount > 0 && !isOverLimit(activeCount, limit) ? (
            <Button label={`+ ${t('today.newHabit')}`} onPress={() => router.push('/habit/new')} />
          ) : null}
        </View>
      }
    >
      <TodayHero
        pet={pet}
        settings={petSettings}
        celebrate={celebrate}
        done={view.doneCount}
        due={view.dueCount}
        today={today}
        hour={hour}
      />

      <UpdateBanner />

      {season ? (
        <AreaStrings>
          <PauseCard pause={season} today={today} />
        </AreaStrings>
      ) : null}

      {activeCount === 0 ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('today.empty')}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('today.emptyHint')}</Text>
          <Button kind="primary" label={t('today.setUp')} onPress={() => router.push('/profile')} />
          <Button kind="quiet" label={t('today.ownHabit')} onPress={() => router.push('/habit/new')} />
        </Card>
      ) : null}

      <FocusCard />

      <OneThingCard
        key={today}
        today={today}
        quarterAim={quarterAim && quarterAim.doneAt === 0 ? quarterAim.text : null}
        onDone={() => setCelebrate((n) => n + 1)}
      />

      {adhdOn && activeCount > 0 ? (
        <AreaStrings>
          <NowCard key={today} view={view} today={today} hour={hour} onTap={onTap} onTiny={onTiny} />
        </AreaStrings>
      ) : null}

      {adhdOn && activeCount > 0 ? (
        <Button
          kind="quiet"
          label={
            showList
              ? t('today.hideList')
              : t('today.showList', { count: view.dueCount + view.later.length, n: f.number(view.dueCount + view.later.length) })
          }
          onPress={() => setShowList((v) => !v)}
        />
      ) : null}

      {listShown
        ? view.sections.map((section) => (
            <View key={section.timeOfDay} style={styles.section}>
              <SectionTitle icon={<TimeIcon time={section.timeOfDay} color={colors.textMuted} />}>
                {t(`time.${section.timeOfDay}`)}
              </SectionTitle>
              {section.items.map((item) => (
                <HabitRow key={item.habit.id} item={item} onTap={onTap} onTiny={onTiny} />
              ))}
            </View>
          ))
        : null}

      {listShown && view.later.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>{t('today.later')}</SectionTitle>
          {view.later.map((item) => (
            <HabitRow key={item.habit.id} item={item} onTap={onTap} onTiny={onTiny} />
          ))}
        </View>
      ) : null}

      {activeCount > 0 && isOverLimit(activeCount, limit) ? (
        <Card muted>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('today.atLimit', { limit: f.number(limit) })}</Text>
        </Card>
      ) : null}

      {predictOn && activeCount > 0 ? (
        <AreaStrings>
          <SlipCard today={today} />
        </AreaStrings>
      ) : null}

      {due ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('review.due')}</Text>
          <Button label={t('review.start')} onPress={() => router.push('/review')} />
        </Card>
      ) : null}

      {hasMore ? <SectionTitle>{t('today.more')}</SectionTitle> : null}
      {hasMore && adhdOn ? (
        <Button kind="quiet" label={showMore ? t('today.hideMore') : t('today.showMore')} onPress={() => setShowMore((v) => !v)} />
      ) : null}

      {moreShown && dayLogOn ? (
        <AreaStrings>
          <DayLogCard key={today} today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && energyOn ? (
        <AreaStrings>
          <EnergyCard />
        </AreaStrings>
      ) : null}

      {moreShown && calmOn ? (
        <AreaStrings>
          <CalmCard />
        </AreaStrings>
      ) : null}

      {moreShown && reflectOn ? (
        <AreaStrings>
          <NotebookCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && planOn ? (
        <AreaStrings>
          <PlanCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && bodyOn ? (
        <AreaStrings>
          <BodyCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && attentionOn ? (
        <AreaStrings>
          <ResetCard today={today} />
          <AttentionCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && balanceOn ? (
        <AreaStrings>
          <BalanceCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && peopleOn ? (
        <AreaStrings>
          <PeopleCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && readingOn ? (
        <AreaStrings>
          <ReadingCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && reflectOn && hour >= 18 ? (
        <AreaStrings>
          <ReflectCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && moneyOn ? (
        <AreaStrings>
          <MoneyCard today={today} />
        </AreaStrings>
      ) : null}

      {moreShown && oneThing ? (
        <Card>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('review.oneThingLabel')}</Text>
          <Text style={[type.heading, { color: colors.text }]}>{oneThing}</Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerLink: {
    minHeight: minTouchTarget,
    paddingHorizontal: space.md,
    borderWidth: 1.5,
    borderRadius: radius.full,
    justifyContent: 'center',
  },
  section: { gap: space.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
