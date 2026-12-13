/**
 * Web version of notify.ts. Browsers can't schedule reminders while the page
 * is closed without a push server, so the web app has none and says so.
 */
import type { ReminderSlot } from '@/core/habits/reminders';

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

export const supported = false;

export async function configure(_labels: ReminderLabels): Promise<void> {}

export async function hasPermission(): Promise<boolean> {
  return false;
}

export async function requestPermission(): Promise<boolean> {
  return false;
}

export async function scheduleAll(_slots: { slot: ReminderSlot; content: ReminderContent }[]): Promise<void> {}

export function onResponse(_handler: (response: ReminderResponse) => void): () => void {
  return () => undefined;
}

export async function snooze(_habitId: string, _content: ReminderContent): Promise<void> {}

export async function scheduleFocusEnd(_at: number, _content: ReminderContent): Promise<void> {}

export async function cancelFocusEnd(): Promise<void> {}
