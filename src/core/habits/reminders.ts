import { parseReminderTime } from './habit';
import type { Habit } from './types';

/**
 * A repeating local reminder. `weekday` uses 1 = Sunday ... 7 = Saturday, as
 * the notification APIs do; it is absent for a reminder that fires every day.
 */
export interface ReminderSlot {
  habitId: string;
  hour: number;
  minute: number;
  weekday?: number;
}

/**
 * The repeating reminders a habit needs. Habits on chosen weekdays remind only
 * on those days; every other schedule reminds daily, since a flexible habit
 * can be done on any day. Archived habits have none.
 */
export function reminderSlots(habit: Habit): ReminderSlot[] {
  if (habit.archived) return [];
  const slots: ReminderSlot[] = [];
  for (const time of habit.reminders) {
    const { hour, minute } = parseReminderTime(time);
    if (habit.schedule.type === 'weekdays') {
      for (const d of habit.schedule.days) slots.push({ habitId: habit.id, hour, minute, weekday: d + 1 });
    } else {
      slots.push({ habitId: habit.id, hour, minute });
    }
  }
  return slots;
}

/** A stable key for a slot, so unchanged reminders are not rescheduled. */
export function slotKey(slot: ReminderSlot): string {
  return `${slot.habitId}@${slot.weekday ?? '*'}@${slot.hour}:${slot.minute}`;
}
