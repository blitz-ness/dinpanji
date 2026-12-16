import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { allTicked, normaliseTicks, toggleTick } from '@/core/habits/routine';
import type { Habit } from '@/core/habits/types';
import { applyCheckIn } from '@/store/actions';
import { useAppStore, useDeviceId } from '@/store/hooks';
import { getLocal, setLocal } from '@/store/local';

import { celebrate, tick } from './motion';
import { useColors } from './theme';
import { minTouchTarget, radius, space, type } from './tokens';

/** Today's ticks for every routine on this device; a new day starts clean. */
const KEY = 'routineTicks';

function readTicks(day: DayKey): Record<string, unknown> {
  try {
    const saved = JSON.parse(getLocal(KEY) ?? 'null') as { day?: unknown; ticks?: unknown } | null;
    return saved && saved.day === day && typeof saved.ticks === 'object' && saved.ticks !== null
      ? (saved.ticks as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function saveTicks(day: DayKey, habitId: string, ticks: number[]): void {
  setLocal(KEY, JSON.stringify({ day, ticks: { ...readTicks(day), [habitId]: ticks } }));
}

function checkIn(store: ReturnType<typeof useAppStore>, habitId: string, day: DayKey, device: string): void {
  applyCheckIn(store, habitId, day, device, { type: 'add', amount: 1 }, Date.now());
}

/**
 * A routine's steps as a checklist. Ticking the last one checks the habit in
 * for the day. Remount with a new key when the day changes.
 */
export function RoutineSteps({ habit, day, done }: { habit: Habit; day: DayKey; done: boolean }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const [ticks, setTicks] = useState(() => normaliseTicks(readTicks(day)[habit.id], habit.steps.length));

  const toggle = (index: number) => {
    const next = toggleTick(ticks, index);
    setTicks(next);
    saveTicks(day, habit.id, next);
    if (!done && allTicked(next, habit.steps.length)) {
      celebrate({ kind: 'done', emoji: habit.emoji, name: habit.name });
      checkIn(store, habit.id, day, device);
    } else {
      tick();
    }
  };

  return (
    <View style={styles.list}>
      {habit.steps.map((step, i) => {
        const on = ticks.includes(i);
        return (
          <Pressable
            key={i}
            accessibilityRole="checkbox"
            aria-checked={on}
            accessibilityLabel={step}
            onPress={() => toggle(i)}
            style={styles.row}
          >
            <View
              style={[styles.box, { borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.accent : 'transparent' }]}
            >
              {on ? <Text style={[type.caption, { color: colors.accentText }]}>✓</Text> : null}
            </View>
            <Text style={[type.body, styles.text, { color: on ? colors.textMuted : colors.text }]}>{step}</Text>
          </Pressable>
        );
      })}
      {allTicked(ticks, habit.steps.length) ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.accent }]}>
          {t('detail.stepsDone')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: minTouchTarget },
  box: { width: 24, height: 24, borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
});
