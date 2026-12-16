import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { addDays } from '@/core/dates';
import { stepFor } from '@/core/habits/checkin';
import { completionOn, logFor } from '@/core/habits/log';
import { bestDayPart, checkInTimes, completionRate, heatmap, totalDoneDays } from '@/core/habits/stats';
import { strength, strengthTrend } from '@/core/habits/strength';
import { applyCheckIn, setRestDay } from '@/store/actions';
import { useAppStore, useCheckIns, useDeviceId, useHabit, useLogs, usePausedDays, useToday, useWeekStart } from '@/store/hooks';
import { Button, Card, ProgressBar, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { healthSupported, healthText, openHealthSettings } from '@/health/healthConnect';
import { FiveSecondStart } from '@/ui/FiveSecondStart';
import { Heatmap } from '@/ui/Heatmap';
import { QuitCard } from '@/ui/QuitCard';
import { RoutineSteps } from '@/ui/RoutineSteps';
import { celebrate, tick } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { minTouchTarget, radius, space, type } from '@/ui/tokens';

const HEATMAP_WEEKS = 16;

function Stat({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[type.heading, { color: colors.text }]}>{value}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

function HabitDetailScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const habit = useHabit(id);
  const logs = useLogs();
  const paused = usePausedDays();
  const checkIns = useCheckIns();
  const store = useAppStore();
  const device = useDeviceId();
  const today = useToday();
  const weekStart = useWeekStart();

  const log = logFor(logs, id ?? '');
  const data = useMemo(() => {
    if (!habit) return null;
    return {
      strength: strength(habit, log, today),
      trend: strengthTrend(habit, log, today, 30),
      week: completionRate(habit, log, addDays(today, -6), today, today),
      month: completionRate(habit, log, addDays(today, -29), today, today),
      total: totalDoneDays(habit, log),
      best: bestDayPart(checkInTimes(checkIns, habit.id)),
      weeks: heatmap(habit, log, today, HEATMAP_WEEKS, weekStart),
    };
  }, [habit, log, today, checkIns, weekStart]);

  if (!habit || !data) {
    return (
      <Screen back title={t('detail.missing')}>
        <Text style={[type.body, { color: colors.textMuted }]}>{t('detail.missingBody')}</Text>
      </Screen>
    );
  }

  const total = log.totals.get(today);
  const amount = total?.amount ?? 0;
  const doneToday = completionOn(habit, log, today) >= 1;
  const resting = log.rests.has(today);
  const inSeason = paused.has(today);
  const counted = habit.kind === 'count' || habit.kind === 'minutes';
  const change = (delta: number) => {
    if (delta > 0 && amount < habit.target && amount + delta >= habit.target)
      celebrate({ kind: 'done', emoji: habit.emoji, name: habit.name });
    else tick();
    applyCheckIn(store, habit.id, today, device, { type: 'add', amount: delta }, Date.now());
  };
  const pct = (v: number | null) => (v === null ? '–' : f.percent(v));
  const details = [
    habit.identity && t('detail.identity', { identity: habit.identity }),
    habit.cue && t('detail.cue', { cue: habit.cue }),
    habit.place && t('detail.place', { place: habit.place }),
    habit.tiny && t('detail.tiny', { tiny: habit.tiny }),
    habit.reason && t('detail.reason', { reason: habit.reason }),
  ].filter(Boolean) as string[];

  return (
    <Screen
      back
      title={habit.name}
      right={
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/habit/[id]/edit', params: { id: habit.id } })}
          style={[styles.edit, { borderColor: colors.border }]}
        >
          <Text style={[type.caption, { color: colors.text }]}>{t('detail.edit')}</Text>
        </Pressable>
      }
    >
      <SectionTitle>{t('detail.today')}</SectionTitle>
      <Card>
        {doneToday ? (
          <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.accent }]}>
            {t('detail.doneLine')}
          </Text>
        ) : null}
        {habit.health ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>{t(`${healthText}.linkedNote.${habit.health}`)}</Text>
        ) : null}
        {habit.health && healthSupported ? (
          <Button kind="quiet" label={t(`${healthText}.openSettings`)} onPress={openHealthSettings} />
        ) : null}
        {counted ? (
          <View style={styles.counter}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('detail.less', { step: f.number(stepFor(habit)) })}
              disabled={amount <= 0}
              onPress={() => change(-stepFor(habit))}
              style={[styles.round, { borderColor: colors.border, opacity: amount <= 0 ? 0.4 : 1 }]}
            >
              <Text style={[type.heading, { color: colors.text }]}>−</Text>
            </Pressable>
            <Text accessibilityLiveRegion="polite" style={[type.title, styles.counterValue, { color: colors.text }]}>
              {habit.kind === 'minutes'
                ? t('today.minutesProgress', { amount: f.number(amount), target: f.number(habit.target) })
                : t('today.countProgress', {
                    amount: f.number(amount),
                    target: f.number(habit.target),
                    unit: habit.unit || t('today.unitDefault'),
                  })}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('detail.more', { step: f.number(stepFor(habit)) })}
              onPress={() => change(stepFor(habit))}
              style={[styles.round, { borderColor: colors.border }]}
            >
              <Text style={[type.heading, { color: colors.text }]}>+</Text>
            </Pressable>
          </View>
        ) : (
          <Button
            kind={doneToday ? 'secondary' : 'primary'}
            label={doneToday ? t('detail.undoToday') : habit.kind === 'avoid' ? t('detail.heldBack') : t('detail.doneToday')}
            onPress={() => {
              if (!doneToday) celebrate({ kind: 'done', emoji: habit.emoji, name: habit.name });
              applyCheckIn(store, habit.id, today, device, doneToday ? { type: 'clear' } : { type: 'add', amount: 1 }, Date.now());
            }}
          />
        )}
        {habit.tiny && !doneToday ? (
          <Button
            label={t('detail.tinyDone', { tiny: habit.tiny })}
            onPress={() => {
              celebrate({ kind: 'done', emoji: habit.emoji, name: habit.tiny });
              applyCheckIn(store, habit.id, today, device, { type: 'tiny' }, Date.now());
            }}
          />
        ) : null}
        {!doneToday && !habit.archived && habit.kind !== 'avoid' ? <FiveSecondStart first={habit.tiny || habit.name} /> : null}
        {habit.kind === 'minutes' && !habit.archived ? (
          <Button label={t('focus.startForHabit')} onPress={() => router.push({ pathname: '/focus', params: { habit: habit.id } })} />
        ) : null}
        {inSeason ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('detail.inSeason')}</Text>
        ) : (
          <Button
            kind="quiet"
            label={resting ? t('detail.endRest') : t('detail.rest')}
            accessibilityHint={t('detail.restHint')}
            onPress={() => setRestDay(store, habit.id, today, !resting)}
          />
        )}
      </Card>

      {habit.kind === 'avoid' && !habit.archived ? (
        <>
          <SectionTitle>{t('quit.title')}</SectionTitle>
          <QuitCard habit={habit} today={today} />
        </>
      ) : null}

      {habit.steps.length > 0 ? (
        <>
          <SectionTitle>{t('detail.steps')}</SectionTitle>
          <Card>
            <RoutineSteps key={`${habit.id}|${today}`} habit={habit} day={today} done={doneToday} />
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('detail.going')}</SectionTitle>
      <Card>
        <View style={styles.strengthHead}>
          <Text style={[type.title, { color: colors.accent }]}>{f.percent(data.strength)}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('detail.strength')}</Text>
        </View>
        <ProgressBar value={data.strength} label={t('detail.strengthLabel', { percent: f.percent(data.strength) })} />
        <View style={styles.trend} importantForAccessibility="no-hide-descendants">
          {data.trend.map((p) => (
            <View key={p.day} style={[styles.trendBar, { height: Math.max(2, p.score * 40), backgroundColor: colors.accent }]} />
          ))}
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('detail.strengthHint')}</Text>
        <View style={[styles.stats, styles.statsTop, { borderTopColor: colors.border }]}>
          <Stat label={t('detail.last7')} value={pct(data.week)} />
          <Stat label={t('detail.last30')} value={pct(data.month)} />
          <Stat label={t('detail.totalDays')} value={f.number(data.total)} />
          <Stat label={t('detail.bestTime')} value={data.best ? t(`dayPart.${data.best}`) : '–'} />
        </View>
      </Card>

      <SectionTitle>{t('detail.calendar')}</SectionTitle>
      <Card>
        <Heatmap weeks={data.weeks} weekStart={weekStart} />
      </Card>

      {details.length > 0 ? (
        <>
          <SectionTitle>{t('detail.plan')}</SectionTitle>
          <Card>
            {details.map((line) => (
              <Text key={line} style={[type.body, { color: colors.text }]}>
                {line}
              </Text>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  edit: { minHeight: minTouchTarget, paddingHorizontal: space.md, borderWidth: 1, borderRadius: radius.full, justifyContent: 'center' },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  counterValue: { flex: 1, textAlign: 'center', fontSize: 22 },
  round: { width: 52, height: 52, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  trend: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 40 },
  trendBar: { flex: 1, borderRadius: 2, opacity: 0.7 },
  strengthHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  statsTop: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, marginTop: space.xs },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  stat: { width: '50%', gap: 2 },
});

/** This screen's text loads with it on the web (see i18n/areas.web.ts). */
export default function HabitDetailScreenWithStrings() {
  return (
    <AreaStrings>
      <HabitDetailScreen />
    </AreaStrings>
  );
}
