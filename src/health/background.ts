/**
 * Reads health data while Dinpanji is closed, about once an hour when the
 * phone allows it (Android and iOS decide the exact time). The task is defined
 * when this file loads, so the root layout imports it.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { openDatabaseSync } from 'expo-sqlite';
import { createMergeableStore } from 'tinybase/mergeable-store';
import { createExpoSqlitePersister } from 'tinybase/persisters/persister-expo-sqlite';

import { dayKey } from '@/core/dates';
import { deviceId } from '@/store/device';
import { liveStore } from '@/store/live';
import { DATABASE_NAME } from '@/store/persistence';

import { readAll, writeAll } from './sync';

export const HEALTH_TASK = 'dinpanji-health-read';
/** Minutes between background reads; the phone may wait longer. */
const INTERVAL_MINUTES = 60;

async function readWhileClosed(): Promise<void> {
  const today = dayKey(new Date());
  const open = liveStore();
  if (open) {
    writeAll(open, await readAll(open, today), today, Date.now());
    return;
  }
  // The app is closed: load the saved store, read the phone, then load again
  // just before writing, so anything saved meanwhile is kept.
  const store = createMergeableStore(deviceId());
  const persister = createExpoSqlitePersister(store, openDatabaseSync(DATABASE_NAME), 'dinpanji');
  try {
    await persister.load();
    const read = await readAll(store, today);
    await persister.load();
    writeAll(store, read, today, Date.now());
    await persister.save();
  } finally {
    await persister.destroy();
  }
}

if (!TaskManager.isTaskDefined(HEALTH_TASK)) {
  TaskManager.defineTask(HEALTH_TASK, async () => {
    try {
      await readWhileClosed();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/** Asks the phone to run the read in the background; does nothing where it can't. */
export async function registerHealthTask(): Promise<void> {
  try {
    if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (await TaskManager.isTaskRegisteredAsync(HEALTH_TASK)) return;
    await BackgroundTask.registerTaskAsync(HEALTH_TASK, { minimumInterval: INTERVAL_MINUTES });
  } catch {
    // Background work is off on this phone; reads still happen when the app opens.
  }
}
