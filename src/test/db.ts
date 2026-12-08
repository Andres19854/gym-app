import { db } from '../db/db';
import { ensureSeed } from '../db/seed';

export async function resetDb(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });
  localStorage.clear();
}

export async function resetAndSeed(): Promise<void> {
  await resetDb();
  await ensureSeed();
}
