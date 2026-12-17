/**
 * Reads work load on this phone when the app starts and each time it comes
 * back to the front or a source is changed: meetings from the calendars the person chose, for the
 * last week and the two weeks ahead, and minutes in work apps for the last
 * week. Only daily totals go into the store. Renders nothing.
 */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { CALENDAR_AHEAD_DAYS, meetingsByDay, trackedApps, workUseByDay } from '@/core/balance/work';
import { addDays, dayRange } from '@/core/dates';
import { useAppStore, useDeviceId, useToday } from '@/store/hooks';
import { useAppKinds, useBalanceOn, useWorkHours, writeMeetings, writeWorkUse } from '@/store/work';

import { calendarGranted, calendarSupported, readEvents } from './calendar';
import { appsOn, chosenCalendars, onSourcesChange } from './local';
import { readAppSpans, workAppsSupported } from './workApps';

/** Days back read each time; older days were read before and don't change. */
const BACK_DAYS = 7;

function midnight(day: string): Date {
  const [y, m, n] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1);
}

export function WorkSync() {
  const store = useAppStore();
  const device = useDeviceId();
  const today = useToday();
  const on = useBalanceOn();
  const hours = useWorkHours();
  const kinds = useAppKinds();
  const latest = useRef({ hours, kinds });
  useEffect(() => {
    latest.current = { hours, kinds };
  }, [hours, kinds]);

  useEffect(() => {
    if (!on || (!calendarSupported && !workAppsSupported)) return;
    let running = false;
    let cancelled = false;
    // The sources changed while they were being read, so what was read is out of date.
    let again = false;
    const sync = async () => {
      if (running) {
        again = true;
        return;
      }
      running = true;
      again = false;
      try {
        const { hours, kinds } = latest.current;
        const first = addDays(today, -BACK_DAYS + 1);
        const past = dayRange(first, today);
        const ids = chosenCalendars();
        if (calendarSupported && ids.length > 0 && (await calendarGranted())) {
          const last = addDays(today, CALENDAR_AHEAD_DAYS);
          const events = await readEvents(ids, midnight(first), midnight(addDays(last, 1)));
          if (!cancelled && !again) writeMeetings(store, device, meetingsByDay(events, hours, dayRange(first, last)), events, today);
        }
        if (workAppsSupported && appsOn()) {
          const spans = await readAppSpans(midnight(first).getTime(), Date.now(), trackedApps(kinds));
          if (!cancelled && !again) writeWorkUse(store, device, workUseByDay(spans, kinds, hours, past), today);
        }
      } finally {
        running = false;
      }
      if (again && !cancelled) await sync();
    };
    void sync();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    const off = onSourcesChange(() => void sync());
    return () => {
      cancelled = true;
      off();
      sub.remove();
    };
  }, [on, store, device, today]);
  return null;
}
