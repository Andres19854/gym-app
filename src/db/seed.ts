import { db } from './db';
import { SEED_EXERCISES } from './exercises-seed';
import { DEFAULT_SETTINGS } from './settings';

export async function ensureSeed(): Promise<void> {
  await db.transaction('rw', db.exercises, db.settings, async () => {
    if ((await db.exercises.count()) === 0) await db.exercises.bulkAdd(SEED_EXERCISES);
    if (!(await db.settings.get('settings'))) await db.settings.put(DEFAULT_SETTINGS);
  });
}
