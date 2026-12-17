import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import type { Habit } from '@/core/habits/types';
import { quitStats, URGE_TRIGGERS, urgeId, type Urge, type UrgeTrigger } from '@/core/habits/urges';
import { logUrge, removeUrge, setInstead, setUrgeTrigger } from '@/store/actions';
import { useAppStore, useDeviceId, useHabits, useUrges } from '@/store/hooks';

import { Button, Card, Chips } from './components';
import { useFormat } from './format';
import { celebrate, tick } from './motion';
import { useColors } from './theme';
import { Fold } from './today/Fold';
import { space, type } from './tokens';

function newUrge(habitId: string, day: DayKey, device: string, slipped: boolean): Urge {
  const at = Date.now();
  return { id: urgeId(device, at), habitId, day, at, device, slipped, trigger: '' };
}

/**
 * Break-a-habit mode on a habit's screen: days since the last slip, buttons
 * to log an urge let pass or a slip, and what the urges have in common.
 */
export function QuitCard({ habit, today }: { habit: Habit; today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const urges = useUrges(habit.id);
  const stats = useMemo(() => quitStats(urges, habit.startDay, today), [urges, habit.startDay, today]);
  const [last, setLast] = useState<Urge | null>(null);
  const lastTrigger = urges.find((u) => u.id === last?.id)?.trigger ?? '';

  const others = useHabits().filter((h) => !h.archived && h.kind !== 'avoid');
  const instead = others.find((h) => h.id === habit.insteadId);

  const log = (slipped: boolean) => {
    const urge = newUrge(habit.id, today, device, slipped);
    logUrge(store, urge);
    setLast(urge);
    if (slipped) tick();
    else celebrate({ kind: 'done', emoji: habit.emoji, name: t('cheer.urge') });
  };

  return (
    <>
      <Card>
        <Text style={[type.title, { color: colors.accent }]}>
          {t('quit.daysClean', { count: stats.daysClean, n: f.number(stats.daysClean) })}
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('quit.longest', { count: stats.longestRun, n: f.number(stats.longestRun) })}
        </Text>
        <Button kind="primary" label={t('quit.passed')} onPress={() => log(false)} />
        <Button label={t('quit.slipped')} onPress={() => log(true)} />
        <Fold label={t('quit.instead')} detail={instead?.name}>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('quit.insteadHint')}</Text>
          {others.length > 0 ? (
            <Chips
              label={t('quit.insteadPick')}
              options={others.map((h) => ({ value: h.id, emoji: h.emoji, label: h.name }))}
              selected={instead ? [instead.id] : []}
              onToggle={(id) => setInstead(store, habit.id, id === instead?.id ? '' : id)}
              radio
            />
          ) : null}
          <Button kind="quiet" label={t('quit.insteadNew')} onPress={() => router.push('/habit/new')} />
        </Fold>
      </Card>

      {last ? (
        <Card muted>
          <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.text }]}>
            {last.slipped ? t('quit.slipNote') : t('quit.passedNote')}
          </Text>
          {instead ? (
            <Button
              label={t('quit.insteadGo', { name: instead.name })}
              onPress={() => router.push({ pathname: '/habit/[id]', params: { id: instead.id } })}
            />
          ) : null}
          <Chips
            label={t('quit.triggerQuestion')}
            options={URGE_TRIGGERS.map((trigger) => ({ value: trigger, label: t(`quit.trigger.${trigger}`) }))}
            selected={lastTrigger ? [lastTrigger] : []}
            onToggle={(trigger: UrgeTrigger) => setUrgeTrigger(store, last.id, lastTrigger === trigger ? '' : trigger)}
            radio
          />
          <View style={styles.row}>
            <Button kind="quiet" label={t('quit.done')} onPress={() => setLast(null)} />
            <Button
              kind="quiet"
              label={t('quit.undo')}
              onPress={() => {
                removeUrge(store, last.id);
                setLast(null);
              }}
            />
          </View>
          {last.slipped ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('quit.undoSlipHint')}</Text> : null}
        </Card>
      ) : null}

      {urges.length > 0 ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>
            {t('quit.week', {
              passed: t('quit.passedCount', { count: stats.passedThisWeek, n: f.number(stats.passedThisWeek) }),
              slips: t('quit.slipCount', { count: stats.slipsThisWeek, n: f.number(stats.slipsThisWeek) }),
            })}
          </Text>
          {stats.peakPart ? (
            <Text style={[type.body, { color: colors.text }]}>
              {t('quit.peak', { part: t(`dayPart.${stats.peakPart}`).toLowerCase() })}
            </Text>
          ) : null}
          {stats.topTrigger ? (
            <>
              <Text style={[type.body, { color: colors.text }]}>
                {t('quit.top', { trigger: t(`quit.trigger.${stats.topTrigger}`).toLowerCase() })}
              </Text>
              {stats.topTrigger !== 'other' ? (
                <Text style={[type.caption, { color: colors.textMuted }]}>{t(`quit.tip.${stats.topTrigger}`)}</Text>
              ) : null}
            </>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
