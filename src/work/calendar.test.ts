import { beforeEach, describe, expect, it, vi } from 'vitest';

import { askCalendar, calendarGranted, phoneCalendars, readEvents } from './calendar.native';

const phone = vi.hoisted(() => ({
  os: 'android',
  read: true,
  answer: 'granted',
  // expo-calendar only says yes when writing is allowed too, and the app never asks for that.
  both: { granted: false, canAskAgain: true },
}));

vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return phone.os;
    },
  },
  PermissionsAndroid: {
    PERMISSIONS: { READ_CALENDAR: 'android.permission.READ_CALENDAR' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' },
    check: async () => phone.read,
    request: async () => phone.answer,
  },
}));

const events = [
  { startDate: '2026-12-17T04:00:00.000Z', endDate: '2026-12-17T05:00:00.000Z', allDay: false, availability: 'busy', status: 'confirmed' },
  { startDate: '2026-12-17T06:00:00.000Z', endDate: '2026-12-17T07:00:00.000Z', allDay: false, availability: 'free', status: 'confirmed' },
  { startDate: '2026-12-17T08:00:00.000Z', endDate: '2026-12-17T09:00:00.000Z', allDay: false, availability: 'busy', status: 'canceled' },
  { startDate: undefined, endDate: undefined, allDay: false, availability: 'busy', status: 'confirmed' },
];
const calendars = [
  { id: '1', title: 'me@home.example', source: { name: 'me@home.example' }, color: '#112233', isVisible: true },
  { id: '2', title: 'Team', source: { name: 'me@work.example' }, color: '#445566', isVisible: true },
  { id: '3', title: 'Hidden', source: { name: 'me@work.example' }, color: '#445566', isVisible: false },
];

vi.mock('expo-calendar', () => ({
  EntityTypes: { EVENT: 'event' },
  Availability: { FREE: 'free' },
  EventStatus: { CANCELED: 'canceled' },
  getCalendarPermissions: async () => phone.both,
  requestCalendarPermissions: async () => phone.both,
  getCalendars: async () => calendars,
  listEvents: async () => events,
}));
describe('the calendar on Android', () => {
  beforeEach(() => {
    Object.assign(phone, { os: 'android', read: true, answer: 'granted', both: { granted: false, canAskAgain: true } });
  });

  it('needs only leave to read', async () => {
    expect(await calendarGranted()).toBe(true);
    expect(await askCalendar()).toBe('allowed');
    phone.read = false;
    expect(await calendarGranted()).toBe(false);
    expect(await phoneCalendars()).toEqual([]);
  });

  it('tells a no from a phone that no longer asks', async () => {
    phone.answer = 'denied';
    expect(await askCalendar()).toBe('denied');
    phone.answer = 'never_ask_again';
    expect(await askCalendar()).toBe('blocked');
  });

  it('lists each calendar with its account, leaving out hidden ones', async () => {
    expect(await phoneCalendars()).toEqual([
      { id: '1', title: 'me@home.example', source: 'me@home.example', color: '#112233' },
      { id: '2', title: 'Team', source: 'me@work.example', color: '#445566' },
    ]);
  });

  it('reads times only, and marks free and cancelled ones', async () => {
    const read = await readEvents(['2'], new Date(0), new Date(1));
    expect(read.map((e) => e.busy)).toEqual([true, false, false]);
    expect(Object.keys(read[0]!).sort()).toEqual(['allDay', 'busy', 'end', 'start']);
    expect(await readEvents([], new Date(0), new Date(1))).toEqual([]);
  });
});

describe('the calendar on iPhone', () => {
  it('goes by what the system says', async () => {
    Object.assign(phone, { os: 'ios', both: { granted: true, canAskAgain: true } });
    expect(await calendarGranted()).toBe(true);
    expect(await askCalendar()).toBe('allowed');
    phone.both = { granted: false, canAskAgain: false };
    expect(await askCalendar()).toBe('blocked');
  });
});
