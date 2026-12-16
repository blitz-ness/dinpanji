/**
 * Focus support's Today card: one habit to do now instead of a list, a quick
 * five-minute start, the reward chosen for it and how much of the day is left.
 * "Not now" moves the habit to the back of the line.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { dayLeft, nextUp, parseRewards, putOff, QUICK_START_MINUTES, rewardFor } from '@/core/adhd/now';
import { dayFromProfile, DEFAULT_DAY } from '@/core/energy/day';
import type { TodayItem, TodayView } from '@/core/habits/today';
import { VALUES } from '@/store/rows';

import { Button, Card, ProgressBar } from '../components';
import { useFocusActions, useFocusState } from '../focus/focusRun';
import { useDuration, useFormat } from '../format';
import { HabitRow } from '../HabitRow';
import { useColors } from '../theme';
import { space, type } from '../tokens';

function useMinuteOfDay(): number {
  const read = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setNow(read()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

interface Props {
  view: TodayView;
  today: string;
  hour: number;
  onTap: (item: TodayItem) => void;
  onTiny: (item: TodayItem) => void;
}

export function NowCard({ view, today, hour, onTap, onTiny }: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const duration = useDuration();
  const [skipped, setSkipped] = useState<string[]>([]);
  const next = useMemo(() => nextUp(view, hour, skipped), [view, hour, skipped]);
  const rawRewards = useValue(VALUES.adhdRewards);
  const rewards = useMemo(() => parseRewards(rawRewards), [rawRewards]);
  const rawProfile = useValue(VALUES.persona);
  const { wake, sleep } = useMemo(() => dayFromProfile(rawProfile) ?? DEFAULT_DAY, [rawProfile]);
  const left = dayLeft(useMinuteOfDay(), wake, sleep);
  const { run } = useFocusState();
  const actions = useFocusActions();

  const habit = next?.item.habit;
  const reward = habit ? rewardFor(rewards, habit.id, today) : null;

  const quickStart = () => {
    actions.start(habit?.kind === 'minutes' ? habit.id : '', QUICK_START_MINUTES);
    router.push('/focus');
  };

  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('adhd.title')}</Text>
      {next ? (
        <>
          <HabitRow item={next.item} onTap={onTap} onTiny={onTiny} nudge />
          {reward ? <Text style={[type.body, { color: colors.text }]}>{t('adhd.reward', { reward })}</Text> : null}
          <View style={styles.row}>
            {run ? null : (
              <Button
                kind="primary"
                style={styles.grow}
                label={t('adhd.quickStart', { count: QUICK_START_MINUTES, n: f.number(QUICK_START_MINUTES) })}
                onPress={quickStart}
              />
            )}
            {next.open > 1 ? (
              <Button
                style={styles.grow}
                label={t('adhd.notNow')}
                accessibilityHint={t('adhd.notNowHint')}
                onPress={() => setSkipped((s) => putOff(s, next.item.habit.id))}
              />
            ) : null}
          </View>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {next.open > 1 ? t('adhd.after', { count: next.open - 1, n: f.number(next.open - 1) }) : t('adhd.last')}
          </Text>
        </>
      ) : (
        <Text style={[type.body, { color: colors.text }]}>{t('adhd.clear')}</Text>
      )}
      {left ? (
        <View style={styles.left}>
          <ProgressBar value={left.share} label={t('adhd.left', { time: duration(left.minutes) })} />
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('adhd.left', { time: duration(left.minutes) })}</Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grow: { flexGrow: 1 },
  left: { gap: space.xs },
});
