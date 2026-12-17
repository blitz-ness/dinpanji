/**
 * Meeting times from the phone's calendar (Android and iPhone). Only the
 * start, end, all-day flag and whether the time is marked busy are read;
 * titles, notes, places and guests never leave the calendar app.
 */
import * as Calendar from 'expo-calendar';
import { PermissionsAndroid, Platform } from 'react-native';

import type { CalendarEvent } from '@/core/balance/work';

import type { CalendarAnswer, PhoneCalendar } from './calendar';

export type { CalendarAnswer, PhoneCalendar } from './calendar';

export const calendarSupported = true;

// On Android expo-calendar asks for reading and writing together. The app blocks writing in its
// manifest, so that answer is always no; reading is asked for on its own here.
const onAndroid = () => Platform.OS === 'android';

export async function calendarGranted(): Promise<boolean> {
  try {
    if (onAndroid()) return await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR);
    return (await Calendar.getCalendarPermissions()).granted;
  } catch {
    return false;
  }
}

export async function askCalendar(): Promise<CalendarAnswer> {
  try {
    if (onAndroid()) {
      const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CALENDAR);
      if (answer === PermissionsAndroid.RESULTS.GRANTED) return 'allowed';
      return answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'denied';
    }
    const { granted, canAskAgain } = await Calendar.requestCalendarPermissions();
    return granted ? 'allowed' : canAskAgain ? 'denied' : 'blocked';
  } catch {
    return 'denied';
  }
}

export async function phoneCalendars(): Promise<PhoneCalendar[]> {
  if (!(await calendarGranted())) return [];
  try {
    const all = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
    // Android gives no events from a calendar that is hidden in the calendar app.
    return all
      .filter((c) => c.isVisible !== false)
      .map((c) => ({
        id: c.id,
        title: c.title ?? '',
        source: c.source?.name ?? c.ownerAccount ?? '',
        color: c.color ?? '',
      }));
  } catch {
    return [];
  }
}

function time(value: string | Date | undefined): number {
  if (!value) return NaN;
  return (value instanceof Date ? value : new Date(value)).getTime();
}

export async function readEvents(ids: string[], from: Date, to: Date): Promise<CalendarEvent[]> {
  if (ids.length === 0 || !(await calendarGranted())) return [];
  try {
    const events = await Calendar.listEvents(ids, from, to);
    const out: CalendarEvent[] = [];
    for (const e of events) {
      const start = time(e.startDate);
      const end = time(e.endDate);
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      const free = e.availability === Calendar.Availability.FREE;
      const cancelled = e.status === Calendar.EventStatus.CANCELED;
      out.push({ start, end, allDay: !!e.allDay, busy: !free && !cancelled });
    }
    return out;
  } catch {
    return [];
  }
}
