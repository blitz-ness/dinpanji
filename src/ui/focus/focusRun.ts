/**
 * The focus timer that is running on this device. The run lives in local
 * storage, so it survives the app being closed; only finished sessions go
 * into the synced store. One module-level copy keeps every screen in step.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { AppState } from 'react-native';

import {
  endsAt,
  isFinished,
  normaliseRun,
  pauseRun,
  resumeRun,
  sessionFrom,
  startRun,
  type FocusRun,
  type FocusSession,
} from '@/core/focus/focus';
import type { Cheer } from '@/core/cheer/cheer';
import type { Habit } from '@/core/habits/types';
import { cancelFocusEnd, requestPermission, scheduleFocusEnd } from '@/reminders/notify';
import { logFocusSession } from '@/store/actions';
import { useAppStore, useDeviceId, useHabits } from '@/store/hooks';
import { getLocal, removeLocal, setLocal } from '@/store/local';
import { celebrate } from '@/ui/motion';

const KEY = 'focusRun';

export interface FocusState {
  run: FocusRun | null;
  /** The session that ended last on this device, shown until the next one starts. */
  last: FocusSession | null;
}

let state: FocusState | undefined;
const listeners = new Set<() => void>();

function load(): FocusRun | null {
  try {
    return normaliseRun(JSON.parse(getLocal(KEY) ?? 'null'));
  } catch {
    return null;
  }
}

function snapshot(): FocusState {
  state ??= { run: load(), last: null };
  return state;
}

function set(next: FocusState): void {
  if (next.run) setLocal(KEY, JSON.stringify(next.run));
  else removeLocal(KEY);
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFocusState(): FocusState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The current time, ticking every second while `live` and when the app comes back. */
export function useNow(live: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(Date.now());
    });
    if (!live) return () => sub.remove();
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [live]);
  return now;
}

/** Clears the run first, so a second caller finds nothing to log twice. */
function endRun(store: ReturnType<typeof useAppStore>, device: string, at: number, keep: boolean): FocusSession | null {
  const run = snapshot().run;
  if (!run) return null;
  const session = keep ? sessionFrom(run, device, at) : null;
  set({ run: null, last: session });
  void cancelFocusEnd();
  if (session) logFocusSession(store, session, at);
  return session;
}

function focusCheer(session: FocusSession, habits: Habit[], t: TFunction): Cheer {
  const habit = habits.find((h) => h.id === session.habitId);
  return { kind: 'done', emoji: habit?.emoji ?? '⏰', name: habit?.name ?? t('focus.title') };
}

export function useFocusActions() {
  const { t } = useTranslation();
  const store = useAppStore();
  const device = useDeviceId();
  const habits = useHabits();

  const ring = useCallback(
    (run: FocusRun, now: number) => {
      const at = endsAt(run, now);
      if (at === null) return;
      const habit = habits.find((h) => h.id === run.habitId);
      const minutes = run.plannedMinutes;
      void scheduleFocusEnd(at, {
        title: t('focus.alarmTitle'),
        body: habit ? t('focus.alarmBodyHabit', { name: habit.name, count: minutes }) : t('focus.alarmBody', { count: minutes }),
      }).catch(() => undefined);
    },
    [habits, t],
  );

  return {
    start: useCallback(
      (habitId: string, minutes: number) => {
        const now = Date.now();
        const run = startRun(habitId, minutes, now);
        set({ run, last: null });
        void requestPermission()
          .then(() => ring(run, Date.now()))
          .catch(() => undefined);
      },
      [ring],
    ),
    pause: useCallback(() => {
      const run = snapshot().run;
      if (!run) return;
      set({ ...snapshot(), run: pauseRun(run, Date.now()) });
      void cancelFocusEnd();
    }, []),
    resume: useCallback(() => {
      const run = snapshot().run;
      if (!run) return;
      const now = Date.now();
      const next = resumeRun(run, now);
      set({ ...snapshot(), run: next });
      ring(next, now);
    }, [ring]),
    /** Ends now and keeps the whole minutes focused so far. */
    finishNow: useCallback(() => {
      const session = endRun(store, device, Date.now(), true);
      if (session) celebrate(focusCheer(session, habits, t));
    }, [store, device, habits, t]),
    /** Ends now and saves nothing. */
    discard: useCallback(() => endRun(store, device, Date.now(), false), [store, device]),
  };
}

/**
 * Saves a run the moment it reaches zero, wherever the person is in the app,
 * and when the app opens after a run ended while it was closed. Renders nothing.
 */
export function FocusKeeper() {
  const { t } = useTranslation();
  const habits = useHabits();
  const store = useAppStore();
  const device = useDeviceId();
  const { run } = useFocusState();
  const now = useNow(run !== null && run.pausedAt === null);
  useEffect(() => {
    const session = run && isFinished(run, now) ? endRun(store, device, now, true) : null;
    if (session) celebrate(focusCheer(session, habits, t));
  }, [run, now, store, device, habits, t]);
  return null;
}
