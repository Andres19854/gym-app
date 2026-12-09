import { db } from './db';
import { addCompletedSet, changeWorkoutDate, deleteFinishedSet } from './history';
import { getWorkoutSets, startWorkout } from './workouts';
import { resetAndSeed } from '../test/db';
import { createFinishedWorkout } from '../test/factories';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
// «Ahora» fijo para los tests: nunca dependen del reloj real.
const NOW = at(2025, 6, 15, 12);

test('changeWorkoutDate desplaza inicio, fin y series lo mismo', async () => {
  const start = at(2025, 6, 10, 18);
  const id = await createFinishedWorkout({
    startedAt: start,
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  const newStart = at(2025, 6, 3, 18);
  await changeWorkoutDate(id, newStart, NOW);
  const w = await db.workouts.get(id);
  expect(w).toMatchObject({ startedAt: newStart, endedAt: newStart + 3_600_000 });
  expect((await getWorkoutSets(id)).map((s) => s.completedAt)).toEqual([newStart + 60_000, newStart + 120_000]);
});

test('changeWorkoutDate rechaza fechas futuras y entrenos en curso, sin tocar nada', async () => {
  const id = await createFinishedWorkout({ startedAt: at(2025, 6, 10), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await expect(changeWorkoutDate(id, NOW + 60_000, NOW)).rejects.toThrow('La fecha no puede ser futura');
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2025, 6, 10));
  const active = await startWorkout();
  await expect(changeWorkoutDate(active, at(2025, 6, 1), NOW)).rejects.toThrow('Solo se pueden editar entrenos terminados');
  await expect(changeWorkoutDate('no-existe', at(2025, 6, 1), NOW)).rejects.toThrow('Entreno no encontrado');
});

test('changeWorkoutDate no deja fin ni series en el futuro al mover a hoy', async () => {
  const id = await createFinishedWorkout({
    startedAt: at(2025, 6, 14, 18),
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  // NOW = 15 jun 12:00; empezar a las 11:30 + 1 h acabaría a las 12:30
  await changeWorkoutDate(id, new Date(2025, 5, 15, 11, 30).getTime(), NOW);
  const w = await db.workouts.get(id);
  expect(w).toMatchObject({ startedAt: NOW - 3_600_000, endedAt: NOW });
  const times = (await getWorkoutSets(id)).map((s) => s.completedAt ?? 0);
  expect(Math.max(...times)).toBeLessThanOrEqual(NOW);
  expect(times).toEqual([NOW - 3_600_000 + 60_000, NOW - 3_600_000 + 120_000]);
});

test('changeWorkoutDate no baja de la medianoche del día elegido', async () => {
  const id = await createFinishedWorkout({ startedAt: at(2025, 6, 14, 18), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const early = new Date(2025, 5, 15, 0, 30).getTime();
  await changeWorkoutDate(id, new Date(2025, 5, 15, 0, 20).getTime(), early);
  expect((await db.workouts.get(id))?.startedAt).toBe(new Date(2025, 5, 15, 0, 0).getTime());
});

test('changeWorkoutDate es atómico: si falla una serie no cambia el entreno', async () => {
  const id = await createFinishedWorkout({ startedAt: at(2025, 6, 10), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  vi.spyOn(db.sets, 'bulkUpdate').mockRejectedValue(new Error('Disco lleno'));
  await expect(changeWorkoutDate(id, at(2025, 6, 1), NOW)).rejects.toThrow('Disco lleno');
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2025, 6, 10));
});

test('addCompletedSet copia la última serie del ejercicio como completada', async () => {
  const start = at(2025, 6, 10);
  const id = await createFinishedWorkout({
    startedAt: start,
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 62.5, reps: 6, type: 'failure' },
      { exerciseId: 'sentadilla', weightKg: 100, reps: 5 },
    ],
  });
  await addCompletedSet(id, 'press-banca');
  const bench = (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'press-banca');
  expect(bench.map((s) => [s.index, s.weightKg, s.reps, s.type, s.completed])).toEqual([
    [0, 60, 8, 'normal', true],
    [1, 62.5, 6, 'failure', true],
    [2, 62.5, 6, 'normal', true],
  ]);
  expect(bench[2].completedAt).toBe(start + 3 * 60_000 + 1000);
  await expect(addCompletedSet(id, 'curl-barra')).rejects.toThrow('Ejercicio no encontrado en el entreno');
});

test('deleteFinishedSet borra solo esa serie y no toca el entreno en curso', async () => {
  const id = await createFinishedWorkout({
    startedAt: at(2025, 6, 10),
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 65, reps: 8 },
    ],
  });
  const [first] = await getWorkoutSets(id);
  await deleteFinishedSet(first.id);
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([65]);
  await deleteFinishedSet('no-existe');

  const active = await startWorkout();
  await db.sets.add({ id: 'en-curso', workoutId: active, exerciseId: 'press-banca', index: 0, weightKg: 0, reps: 8, type: 'normal', completed: false });
  await expect(deleteFinishedSet('en-curso')).rejects.toThrow('Solo se pueden editar entrenos terminados');
});
