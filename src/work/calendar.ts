/**
 * Meeting times from the phone's calendar. Phones only (see
 * calendar.native.ts); the web has no calendar to read.
 */
import type { CalendarEvent } from '@/core/balance/work';

export interface PhoneCalendar {
  id: string;
  title: string;
  /** The account it belongs to, such as an email address, to tell work and home calendars apart. */
  source: string;
  color: string;
}

/** Blocked means the phone won't ask again, so only its settings can allow it. */
export type CalendarAnswer = 'allowed' | 'denied' | 'blocked';

export const calendarSupported = false;

export async function calendarGranted(): Promise<boolean> {
  return false;
}

export async function askCalendar(): Promise<CalendarAnswer> {
  return 'denied';
}

export async function phoneCalendars(): Promise<PhoneCalendar[]> {
  return [];
}

export async function readEvents(_ids: string[], _from: Date, _to: Date): Promise<CalendarEvent[]> {
  return [];
}
