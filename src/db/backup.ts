import { db } from './db';
import { getSettings, updateSettings } from './settings';
import type { ProgressPhoto } from './types';
import { BACKUP_APP, BACKUP_VERSION, type BackupFile } from '../domain/backup';

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64 = ''] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(header)?.[1] ?? 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function exportBackup(includePhotos: boolean): Promise<BackupFile> {
  // Se lee todo en una transacción y las fotos se convierten fuera (FileReader no es de IndexedDB).
  const [exercises, routines, workouts, sets, bodyLogs, photos, settings] = await db.transaction('r', db.tables, () =>
    Promise.all([
      db.exercises.toArray(),
      db.routines.toArray(),
      db.workouts.toArray(),
      db.sets.toArray(),
      db.bodyLogs.toArray(),
      includePhotos ? db.photos.toArray() : Promise.resolve([] as ProgressPhoto[]),
      db.settings.toArray(),
    ]),
  );
  const backupPhotos = await Promise.all(photos.map(async ({ blob, ...rest }) => ({ ...rest, dataUrl: await blobToDataUrl(blob) })));
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    includesPhotos: includePhotos,
    data: { exercises, routines, workouts, sets, bodyLogs, photos: backupPhotos, settings },
  };
}

export async function importBackup(backup: BackupFile): Promise<void> {
  const photos: ProgressPhoto[] = backup.data.photos.map(({ dataUrl, ...rest }) => ({ ...rest, blob: dataUrlToBlob(dataUrl) }));
  await db.transaction('rw', db.tables, async () => {
    const currentLastBackupAt = (await db.settings.get('settings'))?.lastBackupAt ?? 0;
    await Promise.all([db.exercises.clear(), db.routines.clear(), db.workouts.clear(), db.sets.clear(), db.bodyLogs.clear(), db.settings.clear()]);
    await db.exercises.bulkPut(backup.data.exercises);
    await db.routines.bulkPut(backup.data.routines);
    await db.workouts.bulkPut(backup.data.workouts);
    await db.sets.bulkPut(backup.data.sets);
    await db.bodyLogs.bulkPut(backup.data.bodyLogs);
    await db.settings.bulkPut(backup.data.settings);
    // La copia recién restaurada cuenta como copia hecha, pero nunca retrocedemos la fecha.
    await db.settings.put({ ...(await getSettings()), lastBackupAt: Math.max(currentLastBackupAt, backup.exportedAt) });
    if (backup.includesPhotos) {
      await db.photos.clear();
      await db.photos.bulkPut(photos);
    }
  });
}

export async function markBackupDone(): Promise<void> {
  await updateSettings({ lastBackupAt: Date.now() });
}
