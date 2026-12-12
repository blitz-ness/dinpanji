/** Saves the store on phones: one SQLite database, loaded before saving starts. */
import { openDatabaseSync } from 'expo-sqlite';
import type { MergeableStore } from 'tinybase';
import { createExpoSqlitePersister } from 'tinybase/persisters/persister-expo-sqlite';

export const DATABASE_NAME = 'dinpanji.db';

export async function startPersistence(store: MergeableStore): Promise<() => void> {
  const db = openDatabaseSync(DATABASE_NAME);
  const persister = createExpoSqlitePersister(store, db, 'dinpanji');
  await persister.startAutoPersisting();
  return () => {
    void persister.destroy();
  };
}
