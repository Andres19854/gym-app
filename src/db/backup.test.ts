import { blobToDataUrl, dataUrlToBlob, exportBackup, importBackup, markBackupDone } from './backup';
import { db } from './db';
import { createExercise } from './exercises';
import { getSettings } from './settings';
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
