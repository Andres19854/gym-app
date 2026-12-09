import { db } from './db';
import {
  addExerciseToWorkout, addSet, discardWorkout, finishWorkout, getActiveWorkout, getLastFinishedRoutineId,
  getLastSessionSets, getSetsBefore, getWorkoutSets, moveExerciseInWorkout, removeExerciseFromWorkout, removeLastSet,
  replaceExerciseInWorkout, setExerciseNote, startWorkout, toggleSetComplete, toggleWorkoutSuperset,
  updateRoutineFromWorkout, updateSet,
} from './workouts';
import { resetAndSeed } from '../test/db';
import { createFinishedWorkout, createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

async function freeWorkoutWith(...exerciseIds: string[]): Promise<string> {
  const id = await startWorkout();
  for (const exerciseId of exerciseIds) await addExerciseToWorkout(id, exerciseId);
  return id;
}
const order = async (id: string) => (await db.workouts.get(id))!.exercises.map((e) => e.exerciseId);

test('startWorkout copia la rutina y crea las series con el peso objetivo', async () => {
  const routineId = await createRoutineWith('Pecho', [
    { exerciseId: 'press-banca', sets: 2, repMin: 6, restSec: 120, targetWeightKg: 50 },
    { exerciseId: 'aperturas-mancuernas' },
  ]);
  const id = await startWorkout(routineId);
  const w = await db.workouts.get(id);
  expect(w).toMatchObject({ name: 'Pecho', routineId, status: 'in_progress' });
  expect(w?.exercises.map((e) => e.exerciseId)).toEqual(['press-banca', 'aperturas-mancuernas']);
  expect(w?.exercises[0]).toMatchObject({ repMin: 6, repMax: 12, restSec: 120, incrementKg: 2.5 });
  const sets = await getWorkoutSets(id);
  const bench = sets.filter((s) => s.exerciseId === 'press-banca');
  expect(bench.map((s) => [s.index, s.weightKg, s.reps, s.completed])).toEqual([[0, 50, 6, false], [1, 50, 6, false]]);
  expect(sets.filter((s) => s.exerciseId === 'aperturas-mancuernas')).toHaveLength(3);
});

test('entreno libre sin ejercicios', async () => {
  const id = await startWorkout();
  expect(await db.workouts.get(id)).toMatchObject({ name: 'Entreno libre', exercises: [] });
  expect(await getActiveWorkout()).toMatchObject({ id });
});

test('solo puede haber un entreno en curso', async () => {
  await startWorkout();
  await expect(startWorkout()).rejects.toThrow('Ya hay un entreno en curso');
});

test('las series nuevas se rellenan con la última sesión', async () => {
  await createFinishedWorkout({
    startedAt: Date.now() - 86_400_000,
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 62.5, reps: 6, type: 'failure' },
    ],
  });
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 3 }]);
  const id = await startWorkout(routineId);
  const sets = await getWorkoutSets(id);
  expect(sets.map((s) => [s.weightKg, s.reps, s.type])).toEqual([[60, 8, 'normal'], [62.5, 6, 'failure'], [62.5, 6, 'normal']]);
});

test('getLastSessionSets ignora el entreno indicado', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [first] = await getWorkoutSets(id);
  await toggleSetComplete(first.id);
  expect(await getLastSessionSets('sentadilla', id)).toEqual([]);
  expect(await getLastSessionSets('sentadilla')).toHaveLength(1);
});

test('toggleSetComplete marca y desmarca la serie', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [set] = await getWorkoutSets(id);
  expect(await toggleSetComplete(set.id)).toBe(true);
  expect((await db.sets.get(set.id))?.completedAt).toEqual(expect.any(Number));
  expect(await toggleSetComplete(set.id)).toBe(false);
  expect((await db.sets.get(set.id))?.completedAt).toBeUndefined();
});

test('al completar una serie con peso se copia a las pendientes del mismo ejercicio que siguen en 0 kg', async () => {
  const id = await freeWorkoutWith('sentadilla', 'press-banca');
  const squat = (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'sentadilla');
  const bench = (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'press-banca');
  await updateSet(squat[0].id, { weightKg: 60, reps: 5 });
  await updateSet(squat[2].id, { weightKg: 40 });
  await toggleSetComplete(squat[0].id);
  const after = (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'sentadilla');
  expect(after.map((s) => s.weightKg)).toEqual([60, 60, 40]); // la 3 ya tenía peso: no se pisa
  expect(after.map((s) => s.reps)).toEqual([5, squat[1].reps, squat[2].reps]); // las repeticiones no se tocan
  expect((await getWorkoutSets(id)).filter((s) => s.exerciseId === 'press-banca').map((s) => s.weightKg)).toEqual(bench.map((s) => s.weightKg));
});

test('copiar el peso no toca series ya completadas ni anteriores, ni se copia con 0 kg o al desmarcar', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [a, b, c] = await getWorkoutSets(id);
  await toggleSetComplete(c.id); // completada con 0 kg: no copia nada
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([0, 0, 0]);
  await toggleSetComplete(c.id); // desmarcar
  await updateSet(b.id, { weightKg: 50 });
  await toggleSetComplete(c.id); // c completada con 0 kg
  await updateSet(a.id, { weightKg: 70 });
  await toggleSetComplete(b.id); // b (50) se completa: copia a pendientes con 0 kg posteriores; c está completada
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([70, 50, 0]);
  await toggleSetComplete(b.id); // desmarcar no copia
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([70, 50, 0]);
});

test('un calentamiento completado no copia su peso a las series de trabajo; la serie de trabajo sí', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [w, a] = await getWorkoutSets(id);
  await updateSet(w.id, { type: 'warmup', weightKg: 20 });
  await toggleSetComplete(w.id);
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([20, 0, 0]);
  await updateSet(a.id, { weightKg: 60 });
  await toggleSetComplete(a.id);
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([20, 60, 60]);
});

test('una serie de trabajo no rellena un calentamiento pendiente en 0 kg', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [a, w] = await getWorkoutSets(id);
  await updateSet(w.id, { type: 'warmup' });
  await updateSet(a.id, { weightKg: 60 });
  await toggleSetComplete(a.id);
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([60, 0, 60]);
});

test('addExerciseToWorkout usa los ajustes y no permite repetir', async () => {
  const id = await freeWorkoutWith('sentadilla');
  expect((await db.workouts.get(id))?.exercises).toEqual([
    { exerciseId: 'sentadilla', repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5 },
  ]);
  expect(await getWorkoutSets(id)).toHaveLength(3);
  await expect(addExerciseToWorkout(id, 'sentadilla')).rejects.toThrow('ya está en el entreno');
});

test('addSet copia la última serie y removeLastSet la quita', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const sets = await getWorkoutSets(id);
  await updateSet(sets[2].id, { weightKg: 100, reps: 5 });
  await addSet(id, 'sentadilla');
  const after = await getWorkoutSets(id);
  expect(after).toHaveLength(4);
  expect(after[3]).toMatchObject({ index: 3, weightKg: 100, reps: 5, completed: false, type: 'normal' });
  await removeLastSet(id, 'sentadilla');
  expect(await getWorkoutSets(id)).toHaveLength(3);
});

test('updateSet valida los valores y permite borrar el RPE', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [set] = await getWorkoutSets(id);
  await expect(updateSet(set.id, { weightKg: -5 })).rejects.toThrow('Peso no válido');
  await expect(updateSet(set.id, { reps: 2.5 })).rejects.toThrow('Repeticiones no válidas');
  await expect(updateSet(set.id, { rpe: 11 })).rejects.toThrow('RPE no válido');
  await updateSet(set.id, { rpe: 8.5, type: 'warmup' });
  expect(await db.sets.get(set.id)).toMatchObject({ rpe: 8.5, type: 'warmup' });
  await updateSet(set.id, { rpe: undefined });
  expect((await db.sets.get(set.id))?.rpe).toBeUndefined();
});

test('mover, superserie, nota, sustituir y quitar ejercicios', async () => {
  const id = await freeWorkoutWith('sentadilla', 'prensa', 'zancadas');
  await moveExerciseInWorkout(id, 'zancadas', -1);
  expect(await order(id)).toEqual(['sentadilla', 'zancadas', 'prensa']);

  await toggleWorkoutSuperset(id, 0);
  const groups = (await db.workouts.get(id))!.exercises.map((e) => e.supersetGroup);
  expect(groups[0]).toEqual(expect.any(String));
  expect(groups[1]).toBe(groups[0]);
  expect(groups[2]).toBeUndefined();

  await setExerciseNote(id, 'sentadilla', '  Pies más abiertos ');
  expect((await db.workouts.get(id))!.exercises[0].note).toBe('Pies más abiertos');

  await replaceExerciseInWorkout(id, 'prensa', 'hack-squat');
  expect(await order(id)).toEqual(['sentadilla', 'zancadas', 'hack-squat']);
  const sets = await getWorkoutSets(id);
  expect(sets.filter((s) => s.exerciseId === 'hack-squat')).toHaveLength(3);
  expect(sets.some((s) => s.exerciseId === 'prensa')).toBe(false);

  await removeExerciseFromWorkout(id, 'zancadas');
  expect(await order(id)).toEqual(['sentadilla', 'hack-squat']);
  expect((await db.workouts.get(id))!.exercises[0].supersetGroup).toBeUndefined();
  expect((await getWorkoutSets(id)).some((s) => s.exerciseId === 'zancadas')).toBe(false);
});

test('finishWorkout descarta las series sin completar', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [first] = await getWorkoutSets(id);
  await toggleSetComplete(first.id);
  await finishWorkout(id);
  expect(await getActiveWorkout()).toBeUndefined();
  expect(await db.workouts.get(id)).toMatchObject({ status: 'finished', endedAt: expect.any(Number) });
  expect(await getWorkoutSets(id)).toHaveLength(1);
});

test('discardWorkout borra el entreno y sus series', async () => {
  const id = await freeWorkoutWith('sentadilla');
  await discardWorkout(id);
  expect(await db.workouts.get(id)).toBeUndefined();
  expect(await db.sets.count()).toBe(0);
});

test('updateRoutineFromWorkout guarda el peso de trabajo más alto', async () => {
  const routineId = await createRoutineWith('Pierna', [
    { exerciseId: 'sentadilla', sets: 2 },
    { exerciseId: 'prensa', sets: 1, targetWeightKg: 100 },
  ]);
  const id = await startWorkout(routineId);
  const squat = (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'sentadilla');
  await updateSet(squat[0].id, { weightKg: 80 });
  await updateSet(squat[1].id, { weightKg: 85 });
  await toggleSetComplete(squat[0].id);
  await toggleSetComplete(squat[1].id);
  await finishWorkout(id);
  await updateRoutineFromWorkout(id);
  const r = await db.routines.get(routineId);
  expect(r?.exercises[0].targetWeightKg).toBe(85);
  expect(r?.exercises[1].targetWeightKg).toBe(100);
});

test('getLastFinishedRoutineId y getSetsBefore', async () => {
  const routineId = await createRoutineWith('A', []);
  await createFinishedWorkout({ startedAt: 1_000_000, routineId, sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await createFinishedWorkout({ startedAt: 9_000_000, sets: [{ exerciseId: 'sentadilla', weightKg: 110, reps: 5 }] });
  expect(await getLastFinishedRoutineId()).toBe(routineId);
  expect((await getSetsBefore('sentadilla', 5_000_000)).map((s) => s.weightKg)).toEqual([100]);
});
