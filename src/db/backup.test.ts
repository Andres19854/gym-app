import { blobToDataUrl, dataUrlToBlob, exportBackup, importBackup, markBackupDone } from './backup';
import { db } from './db';
import { createExercise } from './exercises';
import { getSettings, updateSettings } from './settings';
import type { ProgressPhoto } from './types';
import { validateBackup } from '../domain/backup';
import { resetAndSeed, resetDb } from '../test/db';
import { createFinishedWorkout, createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

test('exportar e importar conserva todos los datos', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca' }]);
  await createFinishedWorkout({ startedAt: 1_000_000, routineId, sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await createExercise({ name: 'Press landmine', primaryMuscle: 'hombros', secondaryMuscles: [], equipment: 'barra' });
  await db.bodyLogs.add({ id: 'b1', date: 1, weightKg: 80 });

  const backup = await exportBackup(false);
  const json = JSON.parse(JSON.stringify(backup));
  expect(validateBackup(json).ok).toBe(true);
  const before = {
    routines: await db.routines.toArray(),
    workouts: await db.workouts.toArray(),
    sets: await db.sets.toArray(),
    exercises: await db.exercises.count(),
  };

  await resetDb();
  await importBackup(json);
  expect(await db.routines.toArray()).toEqual(before.routines);
  expect(await db.workouts.toArray()).toEqual(before.workouts);
  expect(await db.sets.toArray()).toEqual(before.sets);
  expect(await db.exercises.count()).toBe(before.exercises);
  expect(await db.bodyLogs.get('b1')).toEqual({ id: 'b1', date: 1, weightKg: 80 });
  expect(await getSettings()).toMatchObject({ unit: 'kg', barKg: 20 });
});

test('importar una copia sin fotos conserva las fotos actuales', async () => {
  const backup = await exportBackup(false);
  // En jsdom un Blob no se puede guardar en IndexedDB; para esta prueba basta con un valor simple.
  await db.photos.add({ id: 'p1', date: 1, pose: 'frente', blob: 'x' as unknown as Blob });
  await importBackup(backup);
  expect(await db.photos.count()).toBe(1);
});

test('blobToDataUrl y dataUrlToBlob son inversas', async () => {
  const url = await blobToDataUrl(new Blob(['hola'], { type: 'text/plain' }));
  expect(url).toBe('data:text/plain;base64,aG9sYQ==');
  const blob = dataUrlToBlob(url);
  expect(blob.type).toBe('text/plain');
  expect(await blob.text()).toBe('hola');
});

test('markBackupDone guarda la fecha', async () => {
  await markBackupDone();
  expect((await getSettings()).lastBackupAt).toEqual(expect.any(Number));
});

test('importar reemplaza los datos existentes (no los mezcla)', async () => {
  const oldRoutine = await createRoutineWith('Vieja', [{ exerciseId: 'press-banca' }]);
  await createFinishedWorkout({ startedAt: 1_000, routineId: oldRoutine, sets: [{ exerciseId: 'press-banca', weightKg: 50, reps: 5 }] });
  const backup = await exportBackup(false);
  backup.data.routines = [{ ...backup.data.routines[0], id: 'nueva', name: 'Nueva' }];
  backup.data.workouts = [];
  backup.data.sets = [];

  await importBackup(backup);
  expect((await db.routines.toArray()).map((r) => r.id)).toEqual(['nueva']);
  expect(await db.workouts.count()).toBe(0);
  expect(await db.sets.count()).toBe(0);
});

test('si la importación falla a mitad, la base queda intacta (atómica)', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca' }]);
  await createFinishedWorkout({ startedAt: 1_000, routineId, sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const backup = await exportBackup(false);
  const before = { routines: await db.routines.toArray(), workouts: await db.workouts.toArray(), sets: await db.sets.toArray(), ex: await db.exercises.count() };

  const broken = { ...backup, data: { ...backup.data, routines: [], workouts: [], sets: [{ ...backup.data.sets[0], id: {} as unknown as string }] } };
  await expect(importBackup(broken)).rejects.toThrow();
  expect(await db.routines.toArray()).toEqual(before.routines);
  expect(await db.workouts.toArray()).toEqual(before.workouts);
  expect(await db.sets.toArray()).toEqual(before.sets);
  expect(await db.exercises.count()).toBe(before.ex);
});

test('con includesPhotos reemplaza las fotos con Blobs convertidos', async () => {
  // En jsdom un Blob no se guarda en IndexedDB: se espía bulkPut en lugar de hacer un viaje de ida y vuelta.
  await db.photos.add({ id: 'vieja', date: 1, pose: 'frente', blob: 'x' as unknown as Blob });
  const backup = await exportBackup(false);
  backup.includesPhotos = true;
  backup.data.photos = [{ id: 'nueva', date: 2, pose: 'lado', dataUrl: 'data:text/plain;base64,aG9sYQ==' }];
  const put = vi.spyOn(db.photos, 'bulkPut').mockResolvedValue('nueva');

  await importBackup(backup);
  expect(await db.photos.count()).toBe(0);
  const rows = put.mock.calls[0][0] as readonly { id?: string; blob: Blob }[];
  expect(rows).toHaveLength(1);
  expect(rows[0].id).toBe('nueva');
  expect(rows[0]).not.toHaveProperty('dataUrl');
  expect(rows[0].blob.type).toBe('text/plain');
  put.mockRestore();
});

test('importar conserva la fecha de última copia más reciente', async () => {
  const backup = await exportBackup(false);
  await updateSettings({ lastBackupAt: backup.exportedAt + 5_000 });
  await importBackup(backup);
  expect((await getSettings()).lastBackupAt).toBe(backup.exportedAt + 5_000);

  await updateSettings({ lastBackupAt: 1 });
  await importBackup(backup);
  expect((await getSettings()).lastBackupAt).toBe(backup.exportedAt);
});

test('exportar con fotos e importar conserva los bytes de cada JPEG y los registros corporales', async () => {
  const log = { id: 'b2', date: 2, weightKg: 79.5, bodyFatPct: 18, measurements: { cintura: 82 } };
  await db.bodyLogs.add(log);
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  // fake-indexeddb no conserva el contenido de un Blob en jsdom: se finge la lectura y se espía la escritura
  vi.spyOn(db.photos, 'toArray').mockResolvedValue([{ id: 'p1', date: 3, pose: 'lado', blob: new Blob([bytes], { type: 'image/jpeg' }) }]);
  const json = JSON.parse(JSON.stringify(await exportBackup(true)));
  expect(json.includesPhotos).toBe(true);
  expect(json.data.photos).toEqual([{ id: 'p1', date: 3, pose: 'lado', dataUrl: 'data:image/jpeg;base64,/9j/2Q==' }]);
  expect(validateBackup(json).ok).toBe(true);

  await resetDb();
  const put = vi.spyOn(db.photos, 'bulkPut').mockResolvedValue('p1');
  await importBackup(json);
  expect(await db.bodyLogs.toArray()).toEqual([log]);
  const [row] = put.mock.calls[0][0] as ProgressPhoto[];
  expect(row).toMatchObject({ id: 'p1', date: 3, pose: 'lado' });
  expect(row.blob.type).toBe('image/jpeg');
  expect(new Uint8Array(await row.blob.arrayBuffer())).toEqual(bytes);
});
