/**
 * Meeting times from the phone's calendar (Android and iPhone). Only the
 * start, end, all-day flag and whether the time is marked busy are read;
 * titles, notes, places and guests never leave the calendar app.
 */
import * as Calendar from 'expo-calendar/legacy';

import type { CalendarEvent } from '@/core/balance/work';

import type { PhoneCalendar } from './calendar';

export type { PhoneCalendar } from './calendar';

export const calendarSupported = true;

export async function calendarGranted(): Promise<boolean> {
  try {
    return (await Calendar.getCalendarPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export async function askCalendar(): Promise<boolean> {
  try {
    return (await Calendar.requestCalendarPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export async function phoneCalendars(): Promise<PhoneCalendar[]> {
  if (!(await calendarGranted())) return [];
  try {
    const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    return all.map((c) => ({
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
    const events = await Calendar.getEventsAsync(ids, from, to);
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
