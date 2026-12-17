import { router } from 'expo-router';
import { lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { neighbour, onPlanet, partOfDay } from '@/core/adhd/now';
import type { Charge } from '@/core/charge/charge';
import { aimFor, quarterKey } from '@/core/compass/compass';
import { tapChange } from '@/core/habits/checkin';
import { currentOneThing, reviewDue } from '@/core/habits/review';
import { buildToday, type TodayItem } from '@/core/habits/today';
import { checkInAct } from '@/core/pet/acts';
import { AreaStrings } from '@/i18n/AreaStrings';
import { applyCheckIn } from '@/store/actions';
import {
  useAdhdOn,
  useAims,
  useAppStore,
  useCompassOn,
  useDeviceId,
  useHabits,
  useHabitsByHand,
  useHour,
  useLogs,
  useReviews,
  useToday,
  useWeekStart,
} from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { Button, IconKey, List, Screen } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { Spot } from '@/ui/guide/Spot';
import { HabitRow } from '@/ui/HabitRow';
import { OneThingCard } from '@/ui/OneThingCard';
import type { PetCue } from '@/ui/pet/PetArt';
import { TabIcon } from '@/ui/TabIcon';
import { Fold } from '@/ui/today/Fold';
import { PartTitle } from '@/ui/today/PartTitle';
import { skyFor } from '@/ui/today/sky';
import { skies, space } from '@/ui/tokens';
import { UpdateBanner } from '@/ui/update/UpdateBanner';

const arrange = () => router.push('/arrange');

// The pet and everything it can say load on their own, so the habits show first.
const TodayWorld = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.TodayWorld })));
const NowCard = lazy(() => import('@/ui/adhd/area').then((m) => ({ default: m.NowCard })));

/** Today: the pet's planet with the next habit on it, then the rest as a list. See ADR 59. */
export default function TodayScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const store = useAppStore();
  const device = useDeviceId();
  const today = useToday();
  const hour = useHour();
  const weekStart = useWeekStart();
  const habits = useHabits();
  const logs = useLogs();
  const predictOn = useValue(VALUES.predictOff) !== true;
  const adhdOn = useAdhdOn();
  // With focus support on, the full list waits behind a tap.
  const [showList, setShowList] = useState(false);
  const aims = useAims();
  const quarterAim = useCompassOn() ? aimFor(aims, quarterKey(today)) : null;
  const reviews = useReviews();
  const due = useMemo(() => reviewDue(habits, reviews, today, weekStart), [habits, reviews, today, weekStart]);
  const weekThing = useMemo(() => currentOneThing(reviews, today, weekStart), [reviews, today, weekStart]);
  const byHand = useHabitsByHand();
  const view = useMemo(() => buildToday(habits, logs, today, weekStart, byHand), [habits, logs, today, weekStart, byHand]);
  const activeCount = habits.filter((h) => !h.archived).length;

  // A low Charge makes it a gentle day, where tiny versions lead.
  const [level, setLevel] = useState<Charge['level'] | null>(null);
  // The habit the person turned the planet to, for today only.
  const [picked, setPicked] = useState<{ day: string; id: string } | null>(null);
  const next = useMemo(() => onPlanet(view, hour, picked?.day === today ? picked.id : null), [view, hour, picked, today]);
  const pick = (id: string) => setPicked({ day: today, id });
  // Morning to evening, then any time. One habit alone is already on the planet.
  const groups = useMemo(
    () =>
      view.sections.map((s) => ({ part: s.timeOfDay, items: s.items.filter((i) => !i.done && !i.rest) })).filter((s) => s.items.length > 0),
    [view],
  );
  const alone = !adhdOn && next?.open === 1;
  const done = useMemo(() => view.sections.flatMap((s) => s.items.filter((i) => i.done)), [view]);
  const planned = useMemo(() => view.sections.flatMap((s) => s.items.filter((i) => !i.rest)), [view]);
  const later = useMemo(() => [...view.sections.flatMap((s) => s.items.filter((i) => i.rest && !i.done)), ...view.later], [view]);

  // The pet cheers each time another habit is finished, and dances when that was the last one.
  const [cue, setCue] = useState<PetCue>({ act: 'cheer', n: 0 });
  const play = useCallback((act: PetCue['act']) => setCue((c) => ({ act, n: c.n + 1 })), []);
  const lastDone = useRef<number | null>(null);
  useEffect(() => {
    if (lastDone.current !== null && view.doneCount > lastDone.current) play(checkInAct(view.doneCount >= view.dueCount));
    lastDone.current = view.doneCount;
  }, [view.doneCount, view.dueCount, play]);

  const onTap = useCallback(
    (item: TodayItem) => applyCheckIn(store, item.habit.id, today, device, tapChange(item.habit, item.total), Date.now()),
    [store, today, device],
  );
  const onTiny = useCallback(
    (item: TodayItem) => applyCheckIn(store, item.habit.id, today, device, { type: 'tiny' }, Date.now()),
    [store, today, device],
  );
  const rows = (items: TodayItem[]) => (
    <List inset={48}>
      {items.map((item) => (
        <HabitRow key={item.habit.id} item={item} onTap={onTap} onTiny={onTiny} onHold={activeCount > 1 ? arrange : undefined} />
      ))}
    </List>
  );

  return (
    <Screen
      large
      title={f.shortDate(today)}
      sky={skies[skyFor(hour, level)][0]}
      hero={
        <AreaStrings fallback={<View style={[styles.heroSpace, { backgroundColor: skies[skyFor(hour, level)][0] }]} />}>
          <TodayWorld
            key={today}
            items={planned}
            next={next?.item ?? null}
            more={(next?.open ?? 0) > 1}
            quiet={adhdOn && activeCount > 0}
            onTap={onTap}
            onTiny={onTiny}
            onPick={pick}
            onStep={(step) => next && pick(neighbour(view, next.item.habit.id, step))}
            today={today}
            hour={hour}
            habits={activeCount}
            done={view.doneCount}
            due={view.dueCount}
            reviewDue={due !== null}
            predictOn={predictOn}
            cue={cue}
            onPat={() => play('giggle')}
            onLevel={setLevel}
          />
        </AreaStrings>
      }
      right={
        <View style={styles.keys}>
          <Spot id="focus">
            <IconKey onSky label={t('today.focusKey')} onPress={() => router.push('/focus')}>
              {(color) => <TabIcon name="focus" color={color} size={22} />}
            </IconKey>
          </Spot>
          {activeCount > 0 ? (
            <IconKey primary label={t('today.newHabit')} onPress={() => router.push('/habit/new')}>
              {(color) => <TabIcon name="plus" color={color} size={22} />}
            </IconKey>
          ) : null}
        </View>
      }
    >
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

      {!adhdOn || showList ? (
        <>
          {alone
            ? null
            : groups.map((g, i) => (
                <View key={g.part} style={styles.group}>
                  <PartTitle part={g.part} now={g.part === partOfDay(hour)} onArrange={i === 0 && activeCount > 1 ? arrange : undefined} />
                  {rows(g.items)}
                </View>
              ))}
          {done.length > 0 ? <Fold label={t('today.doneFold', { count: done.length, n: f.number(done.length) })}>{rows(done)}</Fold> : null}
          {later.length > 0 ? (
            <Fold label={t('today.laterFold', { count: later.length, n: f.number(later.length) })}>{rows(later)}</Fold>
          ) : null}
        </>
      ) : null}

      {activeCount > 0 ? (
        <OneThingCard
          key={today}
          today={today}
          weekThing={weekThing}
          quarterAim={quarterAim && quarterAim.doneAt === 0 ? quarterAim.text : null}
          onDone={() => play('cheer')}
        />
      ) : null}

      <UpdateBanner />
    </Screen>
  );
}

const styles = StyleSheet.create({
  keys: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  group: { gap: space.sm },
  heroSpace: { height: 560 },
});
