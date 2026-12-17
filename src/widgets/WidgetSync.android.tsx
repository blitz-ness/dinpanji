import { requireOptionalNativeModule } from 'expo';
import { addUserInteractionListener } from 'expo-widgets';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { buildLogs, logFor } from '@/core/habits/log';
import { buildToday } from '@/core/habits/today';
import { WIDGET_NAME, buildWidgetProps, planTaps, readTaps } from '@/core/widget/today';
import { applyCheckIn } from '@/store/actions';
import { useAppStore, useDeviceId, useHabits, useHabitsByHand, useLogs, useToday, useWeekStart } from '@/store/hooks';
import { getLocal, setLocal } from '@/store/local';
import { TABLES, tableToCheckIns, tableToHabits, tableToRests } from '@/store/rows';

import TodayWidget from './TodayWidget';

const APPLIED_KEY = 'widgetTapsAppliedUntil';
const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

const nativeTaps = requireOptionalNativeModule<{ readProps(name: string): string | null }>('DinpanjiWidgetTaps');

function storedProps(): unknown {
  try {
    const raw = nativeTaps?.readProps(WIDGET_NAME);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Keeps the Today widget in step with the app, and turns taps made in the
 * widget into check-ins: when the app starts, comes to the front, or hears a
 * tap while it runs. Renders nothing.
 */
export function WidgetSync() {
  const { t, i18n } = useTranslation();
  const store = useAppStore();
  const device = useDeviceId();
  const today = useToday();
  const weekStart = useWeekStart();
  // Read so the widget refreshes whenever habits or check-ins change, here or by sync.
  const habits = useHabits();
  const logs = useLogs();
  const byHand = useHabitsByHand();
  const lastSent = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sync = useCallback(() => {
    try {
      const day = today;
      const readLogs = () => buildLogs(tableToCheckIns(store.getTable(TABLES.checkIns)), tableToRests(store.getTable(TABLES.rests)));
      const current = tableToHabits(store.getTable(TABLES.habits), day);

      // 1. Check-ins tapped in the widget since the app last looked.
      const appliedUntil = Number(getLocal(APPLIED_KEY) ?? '0') || 0;
      const before = readLogs();
      const plan = planTaps(readTaps(storedProps()), appliedUntil, current, (id, d) => logFor(before, id).totals.get(d) ?? null);
      plan.checkIns.forEach((c, i) => applyCheckIn(store, c.habitId, c.day, device, c.change, Date.now() + i));
      if (plan.appliedUntil > appliedUntil) setLocal(APPLIED_KEY, String(plan.appliedUntil));

      // 2. Today as the app sees it now.
      const props = buildWidgetProps(
        buildToday(current, plan.checkIns.length > 0 ? readLogs() : before, day, weekStart, byHand),
        day,
        {
          title: t('widget.title'),
          allDone: t('widget.allDone'),
          empty: t('widget.empty'),
          stale: t('widget.stale'),
          digits: i18n.language === 'bn' ? BANGLA_DIGITS : '',
        },
        (n) =>
          t('widget.more', {
            count: n,
            n: i18n.language === 'bn' ? String(n).replace(/\d/g, (c) => BANGLA_DIGITS.charAt(Number(c))) : String(n),
          }),
      );
      const signature = JSON.stringify(props);
      if (plan.checkIns.length === 0 && signature === lastSent.current) return;
      lastSent.current = signature;
      TodayWidget.updateSnapshot(props);
    } catch {
      // The widget is a convenience; never let it break the app.
    }
  }, [store, device, today, weekStart, byHand, t, i18n.language]);

  const soon = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(sync, 250);
  }, [sync]);

  useEffect(() => {
    soon();
  }, [soon, habits, logs]);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') soon();
    });
    const taps = addUserInteractionListener(() => soon());
    return () => {
      appState.remove();
      taps.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [soon]);

  return null;
}
