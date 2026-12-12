import { router } from 'expo-router';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import type { TodayItem } from '@/core/habits/today';

import { useFormat } from './format';
import { celebrate, tick, useReducedMotion } from './motion';
import { useColors } from './theme';
import { minTouchTarget, radius, space, type } from './tokens';

interface Props {
  item: TodayItem;
  onTap: (item: TodayItem) => void;
  onTiny: (item: TodayItem) => void;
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
    parts.push(t('today.countProgress', { amount: f.number(amount), target: f.number(habit.target), unit: habit.unit || t('builder.unitDefault') }));
  } else if (habit.kind === 'minutes') {
    parts.push(t('today.minutesProgress', { amount: f.number(amount), target: f.number(habit.target) }));
  } else if (total?.tiny) {
    parts.push(t('today.tinyDone'));
  }
  if (period) {
    const key = habit.schedule.type === 'perWeek' ? 'today.thisWeek' : habit.schedule.type === 'perMonth' ? 'today.thisMonth' : 'today.thisStretch';
    parts.push(t(key, { done: f.number(period.done), needed: f.number(period.needed) }));
  }
  if (parts.length === 0 && habit.cue) parts.push(habit.cue);
  return parts.join(' · ');
}

function HabitRowInner({ item, onTap, onTiny }: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const { habit, done, completion } = item;
  const progress = useProgressText(item);

  const press = () => {
    const willComplete = !done && (habit.kind !== 'count' || (item.total?.amount ?? 0) + 1 >= habit.target);
    if (willComplete) {
      celebrate();
      if (!reduced) {
        scale.setValue(0.85);
        Animated.spring(scale, { toValue: 1, friction: 3, tension: 180, useNativeDriver: true }).start();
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

  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={habit.name}
        accessibilityHint={t('today.openHint')}
        onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
        style={styles.body}
      >
        <Text style={styles.emoji} importantForAccessibility="no">
          {habit.emoji}
        </Text>
        <View style={styles.text}>
          <Text style={[type.body, styles.name, { color: colors.text }]} numberOfLines={2}>
            {habit.name}
          </Text>
          {progress ? (
            <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={2}>
              {progress}
            </Text>
          ) : null}
          {item.missedLast && habit.tiny ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('today.tinyAction', { tiny: habit.tiny })}
              onPress={() => {
                celebrate();
                onTiny(item);
              }}
              style={[styles.nudge, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={[type.caption, { color: colors.text }]}>{t('today.neverMissTwice', { tiny: habit.tiny })}</Text>
            </Pressable>
          ) : null}
        </View>
      </Pressable>

      <Pressable
        accessibilityRole={habit.kind === 'count' ? 'button' : 'checkbox'}
        accessibilityState={habit.kind === 'count' ? undefined : { checked: done }}
        accessibilityLabel={actionLabel}
        onPress={press}
        hitSlop={6}
        style={styles.checkTarget}
      >
        <Animated.View
          style={[
            styles.check,
            {
              borderColor: done ? colors.accent : colors.border,
              backgroundColor: done ? colors.accent : 'transparent',
              transform: [{ scale }],
            },
          ]}
        >
          {!done && completion > 0 ? (
            <View style={[styles.partial, { height: `${completion * 100}%`, backgroundColor: colors.accent }]} />
          ) : null}
          <Text style={[type.heading, { color: done ? colors.accentText : colors.textMuted }]}>
            {habit.kind === 'count' && !done ? '+' : done ? '✓' : ''}
          </Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}

export const HabitRow = memo(HabitRowInner);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    paddingLeft: space.md,
    paddingRight: space.sm,
    minHeight: 64,
  },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  emoji: { fontSize: 26, width: 34, textAlign: 'center' },
  text: { flex: 1, gap: 2 },
  name: { fontWeight: '600' },
  nudge: { alignSelf: 'flex-start', marginTop: space.xs, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.sm, minHeight: minTouchTarget, justifyContent: 'center' },
  checkTarget: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  check: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  partial: { position: 'absolute', bottom: 0, left: 0, right: 0, opacity: 0.35 },
});
