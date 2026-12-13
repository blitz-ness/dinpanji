/**
 * One chunk for everything about reminders on the phone: the scheduler that
 * the root layout loads and the learned-reminders list in Settings. Both
 * import this file, so the learner's code is not shared code in the first load.
 */
export { LearnedReminders } from './LearnedReminders';
export { ReminderSync } from './ReminderSync';
