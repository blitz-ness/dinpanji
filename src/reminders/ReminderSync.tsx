import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { tapChange } from '@/core/habits/checkin';
import { isDoneOn, logFor } from '@/core/habits/log';
import { reminderSlots, slotKey } from '@/core/habits/reminders';
import { applyCheckIn } from '@/store/actions';
import { useAppStore, useDeviceId, useHabits, useLogs, usePausedDays, useToday } from '@/store/hooks';

import { configure, onResponse, scheduleAll, snooze } from './notify';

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
  const paused = usePausedDays().has(today);

  // Reschedule only when what would be scheduled actually changes.
  const plan = (paused ? [] : habits).flatMap((habit) =>
    reminderSlots(habit).map((slot) => ({
      slot,
      content: {
        title: `${habit.emoji} ${habit.name}`,
        body: habit.cue
          ? t('reminders.bodyCue', { cue: habit.cue, tiny: habit.tiny || habit.name })
          : t('reminders.body', { tiny: habit.tiny || habit.name }),
      },
    })),
  );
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
      onResponse((response) => {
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
      }),
    [store, device],
  );

  return null;
}
