import { router, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import type { Charge } from '@/core/charge/charge';
import { parseCounts } from '@/core/charge/counts';
import { forNowKind } from '@/core/charge/forNow';
import { aimFor, quarterKey } from '@/core/compass/compass';
import { tapChange } from '@/core/habits/checkin';
import { isOverLimit } from '@/core/habits/habit';
import { currentOneThing, reviewDue } from '@/core/habits/review';
import { buildToday, type TodayItem } from '@/core/habits/today';
import { checkInAct } from '@/core/pet/acts';
import { currentOrNext } from '@/core/pause/pause';
import { AreaStrings } from '@/i18n/AreaStrings';
import { applyCheckIn } from '@/store/actions';
import { VALUES } from '@/store/rows';
import {
  useAdhdOn,
  useAppStore,
  useAims,
  useCompassOn,
  useAttentionOn,
  useReflectOn,
  useMoneyOn,
  usePauses,
  usePeopleOn,
  useHour,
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
import { Button, Card, IconKey, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { HabitRow, TimeIcon } from '@/ui/HabitRow';
import { OneThingCard } from '@/ui/OneThingCard';
import { TabIcon } from '@/ui/TabIcon';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { FocusCard } from '@/ui/focus/FocusCard';
import type { PetCue } from '@/ui/pet/PetArt';
import { UpdateBanner } from '@/ui/update/UpdateBanner';

// Cards that only show when something is due load on their own, so the app stays quick for everyone else.
const PauseCard = lazy(() => import('@/ui/pause/area').then((m) => ({ default: m.PauseCard })));
const PeopleCard = lazy(() => import('@/ui/people/PeopleCard').then((m) => ({ default: m.PeopleCard })));
const MoneyCard = lazy(() => import('@/ui/money/area').then((m) => ({ default: m.MoneyCard })));
const NotebookCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.NotebookCard })));
const ResetCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.ResetCard })));
const SlipCard = lazy(() => import('@/ui/predict/Hints').then((m) => ({ default: m.SlipCard })));
const NowCard = lazy(() => import('@/ui/adhd/area').then((m) => ({ default: m.NowCard })));
// The Pulse rings, the pet and the health tiles at the top.
const PulseHero = lazy(() => import('@/ui/pulse/PulseHero').then((m) => ({ default: m.PulseHero })));
// One suggestion for now, and the one-time "What counts today?" card.
const ForNowCard = lazy(() => import('@/ui/pulse/ForNow').then((m) => ({ default: m.ForNowCard })));
const CountsCard = lazy(() => import('@/ui/pulse/Counts').then((m) => ({ default: m.CountsCard })));
// The row of area buds, with the drawn icons it shares with the Garden.
const Buds = lazy(() => import('@/ui/nav/chunk').then((m) => ({ default: m.Buds })));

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
  const compassOn = useCompassOn();
  const predictOn = useValue(VALUES.predictOff) !== true;
  const attentionOn = useAttentionOn();
  const reflectOn = useReflectOn();
  const moneyOn = useMoneyOn();
  const peopleOn = usePeopleOn();
  const adhdOn = useAdhdOn();
  // With focus support on, the full list waits behind a tap.
  const [showList, setShowList] = useState(false);
  // A Garden tile can ask Today to open one area's bud.
  const { bud } = useLocalSearchParams<{ bud?: string }>();
  const pauses = usePauses();
  const season = useMemo(() => currentOrNext(pauses, today), [pauses, today]);
  const hour = useHour();
  const aims = useAims();
  const quarterAim = compassOn ? aimFor(aims, quarterKey(today)) : null;
  const reviews = useReviews();
  const due = useMemo(() => reviewDue(habits, reviews, today, weekStart), [habits, reviews, today, weekStart]);
  const oneThing = useMemo(() => currentOneThing(reviews, today, weekStart), [reviews, today, weekStart]);

  const view = useMemo(() => buildToday(habits, logs, today, weekStart), [habits, logs, today, weekStart]);

  // What counts, and the Charge level the hero reads, shape the For now card and the tiny-first rows.
  const savedCounts = useValue(VALUES.pulseCounts);
  const counts = useMemo(() => parseCounts(savedCounts), [savedCounts]);
  const countsOpen = useValue(VALUES.pulseCountsOpen) === true;
  const askCounts = savedCounts === undefined || countsOpen;
  const [level, setLevel] = useState<Charge['level'] | null>(null);
  const forNow = forNowKind(hour, level, counts);
  const evening = hour >= 21 || hour < 5;

  // The pet hops each time another habit is finished today.
  const [cue, setCue] = useState<PetCue>({ act: 'cheer', n: 0 });
  const cheer = useCallback((allDone: boolean) => setCue((c) => ({ act: checkInAct(allDone), n: c.n + 1 })), []);
  const lastDone = useRef<number | null>(null);
  useEffect(() => {
    if (lastDone.current !== null && view.doneCount > lastDone.current) cheer(view.doneCount >= view.dueCount);
    lastDone.current = view.doneCount;
  }, [view.doneCount, view.dueCount, cheer]);
  const activeCount = habits.filter((h) => !h.archived).length;

  const onTap = useCallback(
    (item: TodayItem) => applyCheckIn(store, item.habit.id, today, device, tapChange(item.habit, item.total), Date.now()),
    [store, today, device],
  );
  const onTiny = useCallback(
    (item: TodayItem) => applyCheckIn(store, item.habit.id, today, device, { type: 'tiny' }, Date.now()),
    [store, today, device],
  );

  const listShown = !adhdOn || showList;
  // The Now marker sits on the first habit still to do.
  const nowId = useMemo(() => {
    for (const section of view.sections) for (const item of section.items) if (!item.done && !item.rest) return item.habit.id;
    return null;
  }, [view.sections]);

  return (
    <Screen
      large
      right={
        <View style={styles.headerRow}>
          <IconKey label={t('today.focusKey')} onPress={() => router.push('/focus')}>
            {(color) => <TabIcon name="focus" color={color} size={22} />}
          </IconKey>
          {activeCount > 0 && !isOverLimit(activeCount, limit) ? (
            <IconKey primary label={t('today.newHabit')} onPress={() => router.push('/habit/new')}>
              {(color) => <TabIcon name="plus" color={color} size={22} />}
            </IconKey>
          ) : null}
        </View>
      }
    >
      <AreaStrings fallback={<View style={evening ? styles.heroSmall : styles.heroSpace} />}>
        <PulseHero
          pet={pet}
          settings={petSettings}
          cue={cue}
          done={view.doneCount}
          due={view.dueCount}
          today={today}
          hour={hour}
          counts={counts}
          onLevel={setLevel}
        />
      </AreaStrings>

      {activeCount > 0 && askCounts ? (
        <AreaStrings>
          <CountsCard initial={counts} />
        </AreaStrings>
      ) : null}

      {activeCount > 0 && forNow ? (
        <AreaStrings>
          <ForNowCard today={today} kind={forNow} />
        </AreaStrings>
      ) : null}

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
        onDone={() => cheer(false)}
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
                <HabitRow
                  key={item.habit.id}
                  item={item}
                  onTap={onTap}
                  onTiny={onTiny}
                  now={item.habit.id === nowId}
                  tinyFirst={level === 'low'}
                />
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

      <AreaStrings>
        <Suspense fallback={null}>
          <Buds today={today} hour={hour} asked={bud} />
        </Suspense>
      </AreaStrings>

      {reflectOn || attentionOn || peopleOn || moneyOn ? (
        <AreaStrings>
          {reflectOn ? <NotebookCard today={today} /> : null}
          {attentionOn ? <ResetCard today={today} /> : null}
          {peopleOn ? <PeopleCard today={today} /> : null}
          {moneyOn ? <MoneyCard today={today} /> : null}
        </AreaStrings>
      ) : null}

      {oneThing ? (
        <Card>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('review.oneThingLabel')}</Text>
          <Text style={[type.heading, { color: colors.text }]}>{oneThing}</Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  heroSpace: { height: 356 },
  heroSmall: { height: 128 },
});
