import { db } from './db';
import { createExercise, deleteExercise, filterExercises, setExerciseArchived, updateExercise } from './exercises';
import { SEED_EXERCISES } from './exercises-seed';
import { createRoutine, saveRoutine } from './routines';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

const input = { name: '  Press landmine ', primaryMuscle: 'hombros' as const, secondaryMuscles: [], equipment: 'barra' as const };

test('createExercise crea un ejercicio propio con el nombre limpio', async () => {
  const id = await createExercise(input);
  expect(await db.exercises.get(id)).toMatchObject({ name: 'Press landmine', isCustom: true, archived: false });
});

test('createExercise rechaza nombres vacíos', async () => {
  await expect(createExercise({ ...input, name: '   ' })).rejects.toThrow('El nombre no puede estar vacío');
});

test('los precargados no se pueden editar ni borrar, pero sí archivar', async () => {
  await expect(updateExercise('press-banca', input)).rejects.toThrow('no se pueden editar');
  await expect(deleteExercise('press-banca')).rejects.toThrow('solo archivar');
  await setExerciseArchived('press-banca', true);
  expect((await db.exercises.get('press-banca'))?.archived).toBe(true);
});

test('un ejercicio propio con historial no se puede borrar', async () => {
  const id = await createExercise(input);
  await db.sets.add({ id: 's1', workoutId: 'w1', exerciseId: id, index: 0, weightKg: 20, reps: 10, type: 'normal', completed: true, completedAt: 1 });
  await expect(deleteExercise(id)).rejects.toThrow('archívalo');
  expect(await db.exercises.get(id)).toBeDefined();
});

test('borrar un ejercicio propio sin historial lo quita también de las rutinas', async () => {
  const id = await createExercise(input);
  const routineId = await createRoutine('Hombro');
  const routine = (await db.routines.get(routineId))!;
  await saveRoutine({ ...routine, exercises: [{ exerciseId: id, sets: 3, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5 }] });
  await deleteExercise(id);
  expect(await db.exercises.get(id)).toBeUndefined();
  expect((await db.routines.get(routineId))?.exercises).toEqual([]);
});

test('updateExercise edita un ejercicio propio', async () => {
  const id = await createExercise(input);
  await updateExercise(id, { ...input, name: 'Landmine press', equipment: 'otro' });
  expect(await db.exercises.get(id)).toMatchObject({ name: 'Landmine press', equipment: 'otro', isCustom: true });
});

test('filterExercises busca sin tildes y por músculo principal o secundario', () => {
  expect(filterExercises(SEED_EXERCISES, 'triceps', '').map((e) => e.id)).toContain('extension-polea');
  const biceps = filterExercises(SEED_EXERCISES, '', 'biceps').map((e) => e.id);
  expect(biceps).toContain('curl-barra');
  expect(biceps).toContain('dominadas-supinas');
  expect(biceps).not.toContain('sentadilla');
  expect(filterExercises(SEED_EXERCISES, 'banca', '').map((e) => e.name)).toEqual([
    'Press de banca',
    'Press de banca con mancuernas',
    'Press de banca agarre cerrado',
  ]);
});
