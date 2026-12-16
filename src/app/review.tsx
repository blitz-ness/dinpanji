import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, Text, View } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import {
  applySuggestion,
  lighterWeek,
  MAX_ONE_THING_LENGTH,
  MAX_REVIEW_NOTE_LENGTH,
  reviewWeek,
  summariseWeek,
  type HabitWeek,
  type ScaleSuggestion,
} from '@/core/habits/review';
import type { Habit } from '@/core/habits/types';
import { aimFor, areaWeeks, daysLeft, quarterKey } from '@/core/compass/compass';
import { inboxOf, leftovers } from '@/core/plan/plan';
import { saveReview, setArchived, updateHabit } from '@/store/actions';
import {
  useAims,
  useAppStore,
  useAreas,
  useCompassOn,
  useHabitAreas,
  useHabits,
  useLogs,
  usePlanItems,
  usePlanOn,
  useReviews,
  useToday,
  useWeekStart,
} from '@/store/hooks';
import { Button, Card, Field, Screen, SectionTitle } from '@/ui/components';
import { useFormat, type Formatters } from '@/ui/format';
import { celebrate } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { EmblemText } from '@/ui/icons/Emblem';

type TFunction = ReturnType<typeof useTranslation>['t'];

/** "8 → 9 glasses", "3 → 4 times a week": what a suggestion changes, in words. */
function changeText(habit: Habit, suggestion: ScaleSuggestion, t: TFunction, f: Formatters): string {
  switch (suggestion.change) {
    case 'target':
      return habit.kind === 'minutes'
        ? t('reviewPage.changeMinutes', { from: f.number(habit.target), to: f.number(suggestion.target) })
        : t('reviewPage.changeCount', { from: f.number(habit.target), to: f.number(suggestion.target), unit: habit.unit });
    case 'times': {
      const from = habit.schedule.type === 'perWeek' || habit.schedule.type === 'perMonth' ? habit.schedule.times : 0;
      const to = suggestion.schedule.type === 'perWeek' || suggestion.schedule.type === 'perMonth' ? suggestion.schedule.times : 0;
      return t(suggestion.schedule.type === 'perWeek' ? 'reviewPage.changeWeek' : 'reviewPage.changeMonth', {
        from: f.number(from),
        to: f.number(to),
      });
    }
    case 'tiny':
      return t('reviewPage.tryTiny', { tiny: habit.tiny });
  }
}

/** Before next week: what waits in the inbox, and the areas that got no time. Shown only with those areas on. */
function ReadyCard() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const today = useToday();
  const planOn = usePlanOn();
  const compassOn = useCompassOn();
  const items = usePlanItems();
  const areas = useAreas();
  const aims = useAims();
  const habits = useHabits();
  const logs = useLogs();
  const links = useHabitAreas();
  const inbox = planOn ? inboxOf(items).length : 0;
  const left = planOn ? leftovers(items, today).length : 0;
  const quiet = compassOn
    ? areaWeeks(areas, habits, links, logs, today)
        .filter((w) => w.habits.length > 0 && w.done === 0)
        .map((w) => `${w.area.emoji} ${w.area.name}`)
    : [];
  const quarter = quarterKey(today);
  const aim = compassOn ? aimFor(aims, quarter) : null;
  if (!planOn && !compassOn) return null;
  return (
    <>
      <SectionTitle>{t('reviewPage.readyTitle')}</SectionTitle>
      <Card>
        {aim && aim.doneAt === 0 ? (
          <Text style={[type.body, { color: colors.text }]}>
            {t('reviewPage.readyAim', { aim: aim.text, count: daysLeft(quarter, today), n: f.number(daysLeft(quarter, today)) })}
          </Text>
        ) : null}
        {quiet.length > 0 ? (
          <Text style={[type.body, { color: colors.text }]}>{t('reviewPage.readyQuiet', { areas: quiet.join(', ') })}</Text>
        ) : compassOn ? (
          <Text style={[type.body, { color: colors.textMuted }]}>{t('reviewPage.readyBalanced')}</Text>
        ) : null}
        {planOn ? (
          <>
            <Text style={[type.body, { color: colors.text }]}>
              {inbox + left === 0
                ? t('reviewPage.readyClear')
                : t('reviewPage.readyInbox', { inbox: f.number(inbox), left: f.number(left) })}
            </Text>
            {inbox + left > 0 ? <Button label={t('reviewPage.readySort')} onPress={() => router.push('/plan')} /> : null}
          </>
        ) : null}
      </Card>
    </>
  );
}

/** The weekly review; its strings load with the area strings. */
export default function ReviewRoute() {
  return (
    <AreaStrings>
      <ReviewScreen />
    </AreaStrings>
  );
}

function ReviewScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const weekStart = useWeekStart();
  const habits = useHabits();
  const logs = useLogs();
  const reviews = useReviews();

  const week = reviewWeek(today, weekStart);
  // Worked out once, so a change made during the review doesn't reshuffle the lists.
  const [summary] = useState(() => summariseWeek(habits, logs, week.start, today));
  const existing = useMemo(() => reviews.find((r) => r.weekStart === week.start), [reviews, week.start]);
  const [oneThing, setOneThing] = useState(existing?.oneThing ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [changed, setChanged] = useState<Set<string>>(new Set());
  // Slow Productivity: grow one habit at a time. The rest stay one tap away.
  const [allGrowing, setAllGrowing] = useState(false);

  const body = [type.body, { color: colors.text }];
  const muted = [type.caption, { color: colors.textMuted }];
  const wins = summary.habits.filter((h) => h.verdict === 'win');
  const misses = summary.habits.filter((h) => h.verdict === 'miss');
  const lighter = lighterWeek(summary);
  const [setAside, setSetAside] = useState(false);
  const growing = wins.filter((h) => h.suggestion?.direction === 'up');

  const apply = (item: HabitWeek) => {
    const current = habits.find((h) => h.id === item.habit.id);
    if (!current || !item.suggestion) return;
    updateHabit(store, applySuggestion(current, item.suggestion));
    setChanged((prev) => new Set(prev).add(item.habit.id));
  };

  const suggestionRow = (item: HabitWeek, label: string) => {
    if (!item.suggestion) return null;
    const done = changed.has(item.habit.id);
    return (
      <View key={item.habit.id} style={{ gap: space.sm }}>
        <EmblemText emoji={item.habit.emoji} style={body}>
          {item.habit.name}: {changeText(item.habit, item.suggestion, t, f)}
        </EmblemText>
        {item.suggestion.change === 'tiny' ? null : (
          <Button
            label={done ? t('reviewPage.changed') : label}
            disabled={done}
            accessibilityHint={t('reviewPage.changeHint', { habit: item.habit.name })}
            onPress={() => apply(item)}
          />
        )}
      </View>
    );
  };

  const finish = () => {
    saveReview(store, { weekStart: week.start, day: today, oneThing: oneThing.trim(), note: note.trim() });
    if (!existing) celebrate({ kind: 'done', emoji: '🏆', name: t('reviewPage.title') });
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen back title={t('reviewPage.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>
        {t('reviewPage.week', { from: f.shortDate(week.start), to: f.shortDate(week.end) })}
      </Text>

      <Card>
        <Text style={body}>
          {summary.overall === null
            ? t('reviewPage.nothingPlanned')
            : t('reviewPage.overview', { days: f.number(summary.activeDays), percent: f.percent(summary.overall) })}
        </Text>
        {summary.overall !== null ? (
          <Button
            kind="quiet"
            label={t('reviewPage.share')}
            onPress={() => {
              const lines = [
                t('reviewPage.shareTitle', { from: f.shortDate(week.start), to: f.shortDate(week.end) }),
                t('reviewPage.overview', { days: f.number(summary.activeDays), percent: f.percent(summary.overall ?? 0) }),
                ...wins.map(
                  (w) => `${w.habit.emoji} ${w.habit.name}: ${t('reviewPage.doneDays', { count: w.doneDays, n: f.number(w.doneDays) })}`,
                ),
                oneThing.trim() ? t('reviewPage.shareNext', { text: oneThing.trim() }) : '',
              ];
              void Share.share({ message: lines.filter(Boolean).join('\n') }).catch(() => undefined);
            }}
          />
        ) : null}
      </Card>

      <SectionTitle>{t('reviewPage.winsTitle')}</SectionTitle>
      <Card>
        {wins.length === 0 ? (
          <Text style={body}>{t('reviewPage.noWins')}</Text>
        ) : (
          wins.map((item) => (
            <EmblemText key={item.habit.id} emoji={item.habit.emoji} style={body}>
              {item.habit.name}: {t('reviewPage.doneDays', { count: item.doneDays, n: f.number(item.doneDays) })}
            </EmblemText>
          ))
        )}
      </Card>

      {growing.length > 0 ? (
        <>
          <SectionTitle>{t('reviewPage.growTitle')}</SectionTitle>
          <Card>
            <Text style={muted}>{t('reviewPage.growHint')}</Text>
            {(allGrowing ? growing : growing.slice(0, 1)).map((item) => suggestionRow(item, t('reviewPage.makeBigger')))}
            {!allGrowing && growing.length > 1 ? (
              <Button
                kind="quiet"
                label={t('reviewPage.growMore', { count: growing.length - 1, n: f.number(growing.length - 1) })}
                onPress={() => setAllGrowing(true)}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('reviewPage.missesTitle')}</SectionTitle>
      <Card>
        {misses.length === 0 ? (
          <Text style={body}>{t('reviewPage.noMisses')}</Text>
        ) : (
          <>
            <Text style={muted}>{t('reviewPage.missesHint')}</Text>
            {misses.map((item) =>
              item.suggestion ? (
                suggestionRow(item, t('reviewPage.makeSmaller'))
              ) : (
                <EmblemText key={item.habit.id} emoji={item.habit.emoji} style={body}>
                  {item.habit.name}: {t('reviewPage.doneDays', { count: item.doneDays, n: f.number(item.doneDays) })}
                </EmblemText>
              ),
            )}
          </>
        )}
      </Card>

      {lighter ? (
        <Card>
          <Text style={[type.heading, { color: colors.text }]}>{t('reviewPage.lighterTitle')}</Text>
          <Text style={muted}>{t('reviewPage.lighterHint')}</Text>
          <Button
            label={
              setAside
                ? t('reviewPage.lighterDone', { habit: lighter.habit.name })
                : t('reviewPage.lighterAction', { habit: lighter.habit.name })
            }
            disabled={setAside}
            onPress={() => {
              setArchived(store, lighter.habit.id, true);
              setSetAside(true);
            }}
          />
        </Card>
      ) : null}

      <ReadyCard />

      <SectionTitle>{t('reviewPage.nextTitle')}</SectionTitle>
      <Card>
        <Field
          label={t('reviewPage.oneThing')}
          hint={t('reviewPage.oneThingHint')}
          value={oneThing}
          onChangeText={setOneThing}
          maxLength={MAX_ONE_THING_LENGTH}
        />
        <Field label={t('reviewPage.note')} value={note} onChangeText={setNote} maxLength={MAX_REVIEW_NOTE_LENGTH} multiline />
      </Card>

      <Button kind="primary" label={existing ? t('reviewPage.update') : t('reviewPage.finish')} onPress={finish} />
    </Screen>
  );
}
