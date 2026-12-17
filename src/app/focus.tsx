import { router, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, View } from 'react-native';

import {
  FOCUS_PRESETS,
  MAX_FOCUS_MINUTES,
  MIN_FOCUS_MINUTES,
  SHORT_FOCUS_MINUTES,
  clampMinutes,
  craftStats,
  elapsedMs,
  flowStats,
  focusedMinutes,
  remainingMs,
  scoreboard,
  suggestedMinutes,
} from '@/core/focus/focus';
import { setSessionCraft, setSessionFlow } from '@/store/actions';
import { useAppStore, useFocusSessions, useHabits, useLogs, usePet, usePetSettings, useToday, useWeekStart } from '@/store/hooks';
import { Button, Card, Choice, Screen, SectionTitle } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFocusActions, useFocusState, useNow } from '@/ui/focus/focusRun';
import { useFocusFormat } from '@/ui/focus/format';
import { AreaStrings } from '@/i18n/AreaStrings';
import { useFormat } from '@/ui/format';
import { tick } from '@/ui/motion';
import { Pet } from '@/ui/pet/Pet';
import { ProgressRing } from '@/ui/ProgressRing';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { TimePick } from '@/ui/time/TimePick';

const RING = 264;

// The sound scenes load with their audio only once a block runs.
const FocusScenes = lazy(() => import('@/ui/focus/Scenes').then((m) => ({ default: m.FocusScenes })));
const ShortOnSleep = lazy(() => import('@/ui/SleepDebtLine').then((m) => ({ default: m.ShortOnSleep })));

export default function FocusScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const ff = useFocusFormat();
  const colors = useColors();
  const params = useLocalSearchParams<{ habit?: string; minutes?: string }>();
  const today = useToday();
  const weekStart = useWeekStart();
  const habits = useHabits();
  const logs = useLogs();
  const sessions = useFocusSessions();
  const { run, last } = useFocusState();
  const actions = useFocusActions();
  const now = useNow(run !== null && run.pausedAt === null);
  const pet = usePet();
  const petSettings = usePetSettings();

  const minuteHabits = habits.filter((h) => !h.archived && h.kind === 'minutes');
  const doneToday = (id: string) => logs.get(id)?.totals.get(today)?.amount ?? 0;
  const suggest = (id: string) => {
    const habit = minuteHabits.find((h) => h.id === id);
    return habit ? suggestedMinutes(habit.target, doneToday(habit.id)) : 25;
  };

  const firstHabit = minuteHabits.some((h) => h.id === params.habit) ? (params.habit ?? '') : '';
  const [habitId, setHabitId] = useState(firstHabit);
  // A deep work block from the day planner opens the timer at its length.
  const asked = Number(params.minutes);
  const [minutes, setMinutes] = useState(() => (Number.isFinite(asked) && asked > 0 ? clampMinutes(asked) : suggest(firstHabit)));
  const store = useAppStore();
  const score = useMemo(() => scoreboard(sessions, today, weekStart), [sessions, today, weekStart]);
  const flow = useMemo(() => flowStats(sessions, today), [sessions, today]);
  const craft = useMemo(() => craftStats(sessions, today), [sessions, today]);
  const lastSession = last ? sessions.find((s) => s.id === last.id) : undefined;
  const bestShown = Math.max(1, ...score.weeks.map((w) => w.minutes));

  const nameOf = (id: string) => habits.find((h) => h.id === id)?.name;
  // Pomodoro dots: blocks done today, four to a round.
  const blocksToday = sessions.filter((s) => s.day === today).length;
  const inRound = blocksToday % 4;

  return (
    <Screen back title={t('focus.title')} scene={run ? undefined : 'focus'} say={t('focus.say')} info={t('focus.intro')}>
      {run ? (
        <>
          <View style={styles.ringWrap}>
            <ProgressRing size={RING} stroke={18} value={elapsedMs(run, now) / (run.plannedMinutes * 60_000)}>
              <Text
                accessibilityRole="timer"
                accessibilityLabel={t('focus.leftLabel', {
                  count: Math.ceil(remainingMs(run, now) / 60_000),
                  n: f.number(Math.ceil(remainingMs(run, now) / 60_000)),
                })}
                style={[type.clock, { color: colors.text }]}
              >
                {ff.clock(remainingMs(run, now))}
              </Text>
              <Text style={[type.caption, styles.ringCaption, { color: colors.textMuted }]} numberOfLines={2}>
                {run.pausedAt !== null
                  ? t('focus.paused')
                  : nameOf(run.habitId)
                    ? t('focus.runningFor', { name: nameOf(run.habitId) })
                    : t('focus.running')}
              </Text>
              {petSettings.hidden ? null : (
                <View style={styles.pet} importantForAccessibility="no-hide-descendants">
                  <Pet
                    stage={pet.stage}
                    mood={run.pausedAt !== null ? pet.mood : 'focusing'}
                    color={petSettings.color}
                    traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
                    size={88}
                  />
                </View>
              )}
            </ProgressRing>
          </View>
          <AreaStrings>
            <View
              style={styles.dots}
              accessible
              accessibilityRole="image"
              accessibilityLabel={t('focusSound.blocksToday', { count: blocksToday, n: f.number(blocksToday) })}
            >
              {[0, 1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={[styles.blockDot, { backgroundColor: i < inRound ? colors.accent : 'transparent', borderColor: colors.accent }]}
                />
              ))}
            </View>
            <FocusScenes running={run.pausedAt === null} />
          </AreaStrings>
          <Button
            kind="primary"
            label={run.pausedAt !== null ? t('focus.resume') : t('focus.pause')}
            onPress={() => {
              tick();
              if (run.pausedAt !== null) actions.resume();
              else actions.pause();
            }}
          />
          <View style={styles.row}>
            <Button
              style={styles.grow}
              label={t('focus.finish')}
              accessibilityHint={t('focus.finishHint')}
              disabled={focusedMinutes(run, now) < 1}
              onPress={() => actions.finishNow()}
            />
            <Button
              style={styles.grow}
              kind="danger"
              label={t('focus.discard')}
              onPress={() => {
                void confirm(t('focus.discardTitle'), t('focus.discardBody'), t('focus.discardYes'), t('common.cancel')).then((yes) => {
                  if (yes) actions.discard();
                });
              }}
            />
          </View>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {Platform.OS === 'web' ? t('focus.alarmNoteWeb') : t('focus.alarmNote')}
          </Text>
        </>
      ) : (
        <>
          {last ? (
            <Card muted>
              <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.text }]}>
                {nameOf(last.habitId)
                  ? t('focus.savedHabit', { time: ff.duration(last.minutes), name: nameOf(last.habitId) })
                  : t('focus.saved', { time: ff.duration(last.minutes) })}
              </Text>
              {/* Flow: how absorbed you were. A rating a tap away, so the best hours show over time. */}
              <Choice
                label={t('focus.flowAsk')}
                options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: f.number(n) }))}
                value={lastSession?.flow ?? 0}
                onChange={(n) => setSessionFlow(store, last.id, n)}
              />
              <Choice
                label={t('focus.craftAsk')}
                options={[1, 2, 3].map((n) => ({ value: n, label: t(`focus.craft.${n}`) }))}
                value={lastSession?.craft ?? 0}
                onChange={(n) => setSessionCraft(store, last.id, n)}
              />
            </Card>
          ) : null}
          <Card>
            <Choice
              scroll
              label={t('focus.forLabel')}
              info={t('focus.noMinutesHabits')}
              options={[
                { value: '', label: t('focus.justFocus') },
                ...minuteHabits.map((h) => ({ value: h.id, emoji: h.emoji, label: h.name })),
              ]}
              value={habitId}
              onChange={(id) => {
                setHabitId(id);
                setMinutes(suggest(id));
              }}
            />
            <TimePick
              label={t('focus.length')}
              value={minutes}
              onChange={setMinutes}
              quick={FOCUS_PRESETS}
              min={MIN_FOCUS_MINUTES}
              max={MAX_FOCUS_MINUTES}
            />
            <Suspense fallback={null}>
              <ShortOnSleep minutes={minutes} />
            </Suspense>
            <Button kind="primary" label={t('focus.start')} onPress={() => actions.start(habitId, minutes)} />
            <Button kind="quiet" label={t('focus.justFive')} onPress={() => actions.start(habitId, SHORT_FOCUS_MINUTES)} />
            <Button
              kind="quiet"
              label={t('focus.moveFirst', { n: f.number(3) })}
              onPress={() => router.push({ pathname: '/stretch', params: { routine: 'burst' } })}
            />
          </Card>
        </>
      )}

      <SectionTitle>{t('focus.scoreboard')}</SectionTitle>
      <Card>
        <View style={styles.totals}>
          {[
            { label: t('focus.today'), minutes: score.todayMinutes },
            { label: t('focus.week'), minutes: score.weekMinutes },
            { label: t('focus.best'), minutes: score.bestWeekMinutes },
          ].map((item) => (
            <View key={item.label} style={styles.total} accessible accessibilityLabel={`${item.label}: ${ff.duration(item.minutes)}`}>
              <Text style={[type.heading, styles.strong, { color: colors.text }]}>{ff.duration(item.minutes)}</Text>
              <Text style={[type.caption, { color: colors.textMuted }]}>{item.label}</Text>
            </View>
          ))}
        </View>
        <View style={styles.bars}>
          {score.weeks.map((w) => (
            <View
              key={w.weekStart}
              style={styles.barColumn}
              accessible
              accessibilityRole="image"
              accessibilityLabel={t('focus.weekBar', { date: f.shortDate(w.weekStart), time: ff.duration(w.minutes) })}
            >
              <View style={[styles.barTrack, { backgroundColor: colors.surfaceMuted }]}>
                <View style={[styles.barFill, { height: `${(w.minutes / bestShown) * 100}%`, backgroundColor: colors.accent }]} />
              </View>
            </View>
          ))}
        </View>
        {flow.rated > 0 ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {flow.bestPart
              ? t('focus.flowBest', {
                  avg: f.number(Math.round(flow.average * 10) / 10),
                  part: t(`dayPart.${flow.bestPart}`).toLowerCase(),
                })
              : t('focus.flowAvg', { avg: f.number(Math.round(flow.average * 10) / 10), count: flow.rated, n: f.number(flow.rated) })}
          </Text>
        ) : null}
        {craft.rated > 0 ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {[
              t('focus.craftNow', { proud: f.number(craft.proud), n: f.number(craft.rated) }),
              craft.ratedBefore > 0 ? t('focus.craftBefore', { proud: f.number(craft.proudBefore), n: f.number(craft.ratedBefore) }) : '',
            ]
              .filter(Boolean)
              .join(' ')}
          </Text>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ringWrap: { alignItems: 'center', paddingVertical: space.sm },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  blockDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  pet: { position: 'absolute', bottom: 2 },
  row: { flexDirection: 'row', gap: space.md },
  grow: { flex: 1 },
  strong: { fontWeight: '800' },
  ringCaption: { textAlign: 'center', maxWidth: RING - 56 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  total: { flexGrow: 1, minWidth: 90 },
  bars: { flexDirection: 'row', gap: space.sm, height: 96, alignItems: 'flex-end', marginTop: space.md },
  barColumn: { flex: 1, height: '100%' },
  barTrack: { flex: 1, borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%' },
});
