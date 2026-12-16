import { router } from 'expo-router';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import type { TodayItem } from '@/core/habits/today';

import { useFormat } from './format';
import { celebrate, tick, usePressKey } from './motion';
import { Path, Svg } from './pet/svg';
import { useColors, useElevation } from './theme';
import { minTouchTarget, radius, space, type } from './tokens';
import { Emblem } from '@/ui/icons/Emblem';

interface Props {
  item: TodayItem;
  onTap: (item: TodayItem) => void;
  onTiny: (item: TodayItem) => void;
  /** Offer the tiny version after a missed day. Off in lists, so they stay short. */
  nudge?: boolean;
}

/** The progress text under a habit's name on the Today screen. */
export function useProgressText(item: TodayItem): string {
  const { t } = useTranslation();
  const f = useFormat();
  const { habit, total, period } = item;
  const amount = total?.amount ?? 0;
  if (item.rest) return t('today.restDay');
  if (total?.tiny && amount < habit.target && habit.kind !== 'check' && habit.kind !== 'avoid') {
    return t('today.tinyDone');
  }
  if (period && period.done >= period.needed && !item.done) return t('today.periodMet');
  const parts: string[] = [];
  if (habit.kind === 'count') {
    parts.push(
      t('today.countProgress', { amount: f.number(amount), target: f.number(habit.target), unit: habit.unit || t('builder.unitDefault') }),
    );
  } else if (habit.kind === 'minutes') {
    parts.push(t('today.minutesProgress', { amount: f.number(amount), target: f.number(habit.target) }));
  } else if (total?.tiny) {
    parts.push(t('today.tinyDone'));
  }
  if (period) {
    const key =
      habit.schedule.type === 'perWeek' ? 'today.thisWeek' : habit.schedule.type === 'perMonth' ? 'today.thisMonth' : 'today.thisStretch';
    parts.push(t(key, { done: f.number(period.done), needed: f.number(period.needed) }));
  }
  if (parts.length === 0 && habit.cue) parts.push(habit.cue);
  return parts.join(' · ');
}

function HabitRowInner({ item, onTap, onTiny, nudge }: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const raised = useElevation();
  const key = usePressKey();
  const reduced = key.reduced;
  const [scale] = useState(() => new Animated.Value(1));
  const { habit, done, completion } = item;
  const progress = useProgressText(item);

  const press = () => {
    const willComplete = !done && (habit.kind !== 'count' || (item.total?.amount ?? 0) + 1 >= habit.target);
    if (willComplete) {
      celebrate();
      if (!reduced) {
        scale.setValue(0.6);
        Animated.spring(scale, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }).start();
      }
    } else {
      tick();
    }
    onTap(item);
  };

  const actionLabel = done
    ? habit.kind === 'count'
      ? t('today.addOne', { name: habit.name })
      : t('today.undo', { name: habit.name })
    : habit.kind === 'count'
      ? t('today.addOne', { name: habit.name })
      : t('today.markDone', { name: habit.name });

  const amount = item.total?.amount ?? 0;
  const pips = habit.kind === 'count' && habit.target > 1 && habit.target <= 12 ? habit.target : 0;
  const mark = done ? 'M5 12.5l4.5 4.5L19 7.5' : habit.kind === 'count' ? 'M12 6v12M6 12h12' : null;

  return (
    <View style={[styles.row, done ? { backgroundColor: colors.doneSoft } : [raised, { backgroundColor: colors.surface }]]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={habit.name}
        accessibilityHint={t('today.openHint')}
        onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
        style={styles.body}
      >
        <View
          style={[styles.blob, { backgroundColor: done ? colors.surface : colors.surfaceMuted }]}
          importantForAccessibility="no-hide-descendants"
        >
          <Emblem emoji={habit.emoji} size={30} />
        </View>
        <View style={styles.text}>
          <Text style={[type.bodyStrong, { color: colors.text }]} numberOfLines={2}>
            {habit.name}
          </Text>
          {progress ? (
            <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={2}>
              {progress}
            </Text>
          ) : null}
          {pips ? (
            <View style={styles.pips} importantForAccessibility="no-hide-descendants">
              {Array.from({ length: pips }, (_, i) => (
                <View key={i} style={[styles.pip, { backgroundColor: i < amount ? colors.done : colors.border }]} />
              ))}
            </View>
          ) : null}
          {nudge && item.missedLast && habit.tiny && !done ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('today.tinyAction', { tiny: habit.tiny })}
              onPress={() => {
                celebrate();
                onTiny(item);
              }}
              style={[styles.nudge, { backgroundColor: colors.warmSoft }]}
            >
              <Text style={[type.caption, { color: colors.warmText }]}>{t('today.neverMissTwice', { tiny: habit.tiny })}</Text>
            </Pressable>
          ) : null}
        </View>
      </Pressable>

      <Pressable
        accessibilityRole={habit.kind === 'count' ? 'button' : 'checkbox'}
        accessibilityState={habit.kind === 'count' ? undefined : { checked: done }}
        accessibilityLabel={actionLabel}
        onPress={press}
        onPressIn={key.onPressIn}
        onPressOut={key.onPressOut}
        hitSlop={6}
        style={styles.checkTarget}
      >
        <View
          style={[
            styles.edge,
            { backgroundColor: done ? colors.doneEdge : habit.kind === 'count' ? colors.accentSoftEdge : 'transparent' },
          ]}
        >
          <Animated.View
            style={[
              styles.check,
              done
                ? { backgroundColor: colors.done }
                : habit.kind === 'count'
                  ? { backgroundColor: colors.accentSoft }
                  : { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.control },
              key.face,
            ]}
          >
            {!done && completion > 0 ? (
              <View style={[styles.partial, { height: `${completion * 100}%`, backgroundColor: colors.done }]} />
            ) : null}
            {mark ? (
              <Animated.View style={{ transform: [{ scale }] }}>
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path
                    d={mark}
                    stroke={done ? colors.onDone : colors.accent}
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </Svg>
              </Animated.View>
            ) : null}
          </Animated.View>
        </View>
      </Pressable>
    </View>
  );
}

export const HabitRow = memo(HabitRowInner);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    paddingLeft: space.md,
    paddingRight: space.xs,
    minHeight: 68,
  },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  blob: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  pips: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginTop: 2 },
  pip: { width: 14, height: 5, borderRadius: radius.full },
  nudge: {
    alignSelf: 'flex-start',
    marginTop: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.full,
    minHeight: minTouchTarget,
    justifyContent: 'center',
  },
  checkTarget: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  edge: { borderRadius: radius.full, paddingBottom: 3 },
  check: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  partial: { position: 'absolute', bottom: 0, left: 0, right: 0, opacity: 0.3 },
});
