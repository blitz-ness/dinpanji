/**
 * Local reminders on phones. Nothing goes through a push server: every
 * reminder is scheduled on the device itself.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { ReminderSlot } from '@/core/habits/reminders';

export const CATEGORY = 'habit';
export const ACTION_DONE = 'done';
export const ACTION_SNOOZE = 'snooze';
const CHANNEL = 'reminders';
const SNOOZE_SECONDS = 10 * 60;
/** The one notification that says a focus session has ended. Reminder changes leave it alone. */
const FOCUS_ID = 'focus-end';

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
      .filter((n) => n.identifier !== FOCUS_ID)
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

/** Calls back for each reminder the person acts on, including the one that opened the app. */
export function onResponse(handler: (response: ReminderResponse) => void): () => void {
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    const r = toResponse(last);
    if (r) handler(r);
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener((event) => {
    const r = toResponse(event);
    if (r) handler(r);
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
