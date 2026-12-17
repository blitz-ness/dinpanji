/**
 * Local reminders on phones. Nothing goes through a push server: every
 * reminder is scheduled on the device itself.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { DayKey } from '@/core/dates';
import type { ReminderSlot } from '@/core/habits/reminders';
import { LIFE_KEYS, type LifeKey } from '@/core/reminders/life';

export const CATEGORY = 'habit';
export const ACTION_DONE = 'done';
export const ACTION_SNOOZE = 'snooze';
const CHANNEL = 'reminders';
/** Its own channel, so the questions can be silenced in the phone's settings without losing habit reminders. */
const LIFE_CHANNEL = 'life';
const SNOOZE_SECONDS = 10 * 60;
/** The one notification that says a focus session has ended. Reminder changes leave it alone. */
const FOCUS_ID = 'focus-end';
/** Questions about the Life areas. They are scheduled on their own, so reminder changes leave them alone too. */
const LIFE_PREFIX = 'life-';

export interface ReminderContent {
  title: string;
  body: string;
}

export interface ReminderLabels {
  channel: string;
  done: string;
  snooze: string;
}

export interface ReminderResponse {
  habitId: string;
  action: 'done' | 'snooze' | 'open';
  content: ReminderContent;
}

/** A question about a Life area, at one moment. */
export interface LifeNotice {
  key: LifeKey;
  day: DayKey;
  at: Date;
  content: ReminderContent;
}

export const supported = true;

let configured = false;

export async function configure(labels: ReminderLabels): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: labels.channel,
      importance: AndroidImportance.DEFAULT,
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ACTION_DONE, buttonTitle: labels.done, options: { opensAppToForeground: true } },
    { identifier: ACTION_SNOOZE, buttonTitle: labels.snooze, options: { opensAppToForeground: false } },
  ]);
  configured = true;
}

export async function hasPermission(): Promise<boolean> {
  const { granted } = await Notifications.getPermissionsAsync();
  return granted;
}

/** Asks once, at the moment a reminder is set, never on first launch. */
export async function requestPermission(): Promise<boolean> {
  if (await hasPermission()) return true;
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

/** Replaces every scheduled reminder with these slots. */
export async function scheduleAll(slots: { slot: ReminderSlot; content: ReminderContent }[]): Promise<void> {
  if (!configured) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier !== FOCUS_ID && !n.identifier.startsWith(LIFE_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)),
  );
  if (slots.length === 0 || !(await hasPermission())) return;
  for (const { slot, content } of slots) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: content.title,
        body: content.body,
        data: { habitId: slot.habitId },
        categoryIdentifier: CATEGORY,
      },
      trigger:
        slot.weekday === undefined
          ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: slot.hour, minute: slot.minute, channelId: CHANNEL }
          : {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: slot.weekday,
              hour: slot.hour,
              minute: slot.minute,
              channelId: CHANNEL,
            },
    });
  }
}

function toResponse(r: Notifications.NotificationResponse): ReminderResponse | null {
  const habitId = r.notification.request.content.data?.habitId;
  if (typeof habitId !== 'string') return null;
  const action = r.actionIdentifier === ACTION_DONE ? 'done' : r.actionIdentifier === ACTION_SNOOZE ? 'snooze' : 'open';
  return {
    habitId,
    action,
    content: { title: r.notification.request.content.title ?? '', body: r.notification.request.content.body ?? '' },
  };
}

/** Calls back for each reminder or Life question the person acts on, including the one that opened the app. */
export function onResponse(handler: (response: ReminderResponse) => void, onLife: (key: LifeKey) => void): () => void {
  const handle = (event: Notifications.NotificationResponse) => {
    const r = toResponse(event);
    if (r) handler(r);
    const key = LIFE_KEYS.find((k) => k === event.notification.request.content.data?.life);
    if (key) onLife(key);
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    handle(last);
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener((event) => {
    handle(event);
    void Notifications.dismissNotificationAsync(event.notification.request.identifier).catch(() => undefined);
  });
  return () => sub.remove();
}

export async function snooze(habitId: string, content: ReminderContent): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { ...content, data: { habitId }, categoryIdentifier: CATEGORY },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: SNOOZE_SECONDS, channelId: CHANNEL },
  });
}

/** Rings once when a focus session ends, even if the app is closed. Replaces any earlier one. */
export async function scheduleFocusEnd(at: number, content: ReminderContent): Promise<void> {
  await cancelFocusEnd();
  if (!(await hasPermission())) return;
  const seconds = Math.max(1, Math.round((at - Date.now()) / 1000));
  await Notifications.scheduleNotificationAsync({
    identifier: FOCUS_ID,
    content: { title: content.title, body: content.body, data: { focus: true } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: CHANNEL },
  });
}

export async function cancelFocusEnd(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(FOCUS_ID).catch(() => undefined);
}

const lifeId = (key: LifeKey, day: DayKey) => `${LIFE_PREFIX}${day}-${key}`;

let lifeQueue: Promise<void> = Promise.resolve();

/** Replaces the Life questions still to come with these. Calls wait for each other, so the last one wins. */
export function scheduleLife(notices: readonly LifeNotice[], channelName: string): Promise<void> {
  lifeQueue = lifeQueue
    .then(async () => {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      const old = scheduled.filter((n) => n.identifier.startsWith(LIFE_PREFIX));
      await Promise.all(old.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)));
      if (notices.length === 0 || !(await hasPermission())) return;
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(LIFE_CHANNEL, { name: channelName, importance: AndroidImportance.DEFAULT });
      }
      for (const { key, day, at, content } of notices) {
        await Notifications.scheduleNotificationAsync({
          identifier: lifeId(key, day),
          content: { ...content, data: { life: key } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: LIFE_CHANNEL },
        });
      }
    })
    .catch(() => undefined);
  return lifeQueue;
}

/** Takes a question out of the phone's list once it is answered. */
export async function dismissLife(key: LifeKey, day: DayKey): Promise<void> {
  await Notifications.dismissNotificationAsync(lifeId(key, day)).catch(() => undefined);
}
