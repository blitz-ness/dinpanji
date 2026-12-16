import { router } from 'expo-router';
import type { TFunction } from 'i18next';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useValue } from 'tinybase/ui-react';

import { tapChange } from '@/core/habits/checkin';
import { isDoneOn, logFor } from '@/core/habits/log';
import { reminderSlots, slotKey } from '@/core/habits/reminders';
import type { Habit } from '@/core/habits/types';
import type { WordArm } from '@/core/reminders/learn';
import { applyCheckIn } from '@/store/actions';
import { useAppStore, useCheckIns, useDeviceId, useHabits, useLogs, usePausedDays, useToday } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { learnedReminder, loadLearning, saveLearning, updateLearning } from './learning';
import { lifeHref } from './lifeNow';
import { configure, onResponse, scheduleAll, snooze, supported } from './notify';

/** The reminder's text in the chosen wording; the default is the cue line when there's a cue. */
function bodyFor(habit: Habit, word: WordArm | null, t: TFunction): string {
  const tiny = habit.tiny || habit.name;
  switch (word) {
    case 'identity':
      if (habit.identity) return t('reminders.bodyIdentity', { identity: habit.identity, tiny });
      break;
    case 'why':
      if (habit.reason) return t('reminders.bodyWhy', { reason: habit.reason, tiny });
      break;
    case 'neverTwice':
      return t('reminders.bodyNeverTwice', { tiny });
    case 'start':
      return t('reminders.bodyStart', { tiny });
    case 'tiny':
      return t('reminders.body', { tiny });
    default:
      break;
  }
  return habit.cue ? t('reminders.bodyCue', { cue: habit.cue, tiny }) : t('reminders.body', { tiny });
}

/**
 * Keeps the phone's scheduled reminders in step with the habits, and handles
 * the Done and Snooze buttons on a reminder. Renders nothing.
 */
export function ReminderSync() {
  const { t, i18n } = useTranslation();
  const habits = useHabits();
  const logs = useLogs();
  const today = useToday();
  const store = useAppStore();
  const device = useDeviceId();
  const ready = useRef<Promise<void> | null>(null);
  const latest = useRef({ habits, logs, today });
  useEffect(() => {
    latest.current = { habits, logs, today };
  }, [habits, logs, today]);

  useEffect(() => {
    ready.current = configure({
      channel: t('reminders.channel'),
      done: t('reminders.done'),
      snooze: t('reminders.snooze'),
    }).catch(() => undefined);
  }, [t, i18n.language]);

  // During a gentle season every reminder stays quiet; they come back once it ends.
  const pausedDays = usePausedDays();
  const paused = pausedDays.has(today);

  // Reminders that learn: once a day, count how the last ones went and choose today's time and wording.
  const learnOff = useValue(VALUES.learnRemindersOff) === true;
  const learnOn = supported && !learnOff;
  const checkIns = useCheckIns();
  const learning = useMemo(() => {
    if (!learnOn) return null;
    const now = new Date();
    const minute = now.getHours() * 60 + now.getMinutes();
    return updateLearning(loadLearning(), habits, logs, checkIns, pausedDays, today, minute, Math.random);
  }, [learnOn, habits, logs, checkIns, pausedDays, today]);
  useEffect(() => {
    if (learning) saveLearning(learning);
  }, [learning]);

  // Reschedule only when what would be scheduled actually changes.
  const plan = (paused ? [] : habits).flatMap((original) => {
    const { habit, word } = learning ? learnedReminder(original, learning) : { habit: original, word: null };
    return reminderSlots(habit).map((slot) => ({
      slot,
      content: { title: `${habit.emoji} ${habit.name}`, body: bodyFor(habit, word, t) },
    }));
  });
  const signature = JSON.stringify(plan.map((p) => [slotKey(p.slot), p.content.title, p.content.body]));

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await ready.current;
      if (!cancelled) await scheduleAll(plan).catch(() => undefined);
    })();
    return () => {
      cancelled = true;
    };
    // `plan` is rebuilt every render; `signature` captures what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(
    () =>
      onResponse(
        (response) => {
          if (response.action === 'snooze') {
            void snooze(response.habitId, response.content).catch(() => undefined);
            return;
          }
          if (response.action !== 'done') return;
          const { habits: current, logs: currentLogs, today: day } = latest.current;
          const habit = current.find((h) => h.id === response.habitId);
          if (!habit) return;
          const log = logFor(currentLogs, habit.id);
          if (isDoneOn(habit, log, day)) return;
          const change =
            habit.kind === 'count'
              ? { type: 'add' as const, amount: Math.max(1, habit.target - (log.totals.get(day)?.amount ?? 0)) }
              : tapChange(habit, log.totals.get(day) ?? null);
          applyCheckIn(store, habit.id, day, device, change, Date.now());
        },
        (key) => router.navigate(lifeHref(key)),
      ),
    [store, device],
  );

  return null;
}
