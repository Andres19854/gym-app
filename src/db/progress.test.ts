import { db } from './db';
import { getExerciseActivity, getExerciseHistory, getFinishedWorkouts, getWorkoutsSince } from './progress';
import { addExerciseToWorkout, startWorkout, toggleSetComplete } from './workouts';
import { resetAndSeed } from '../test/db';
import { createFinishedWorkout } from '../test/factories';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

async function withActiveBenchSet(): Promise<string> {
  const active = await startWorkout();
  await addExerciseToWorkout(active, 'press-banca');
  const [first] = await db.sets.where('workoutId').equals(active).toArray();
  await toggleSetComplete(first.id);
  return active;
}

test('getFinishedWorkouts devuelve solo los terminados, del más reciente al más antiguo', async () => {
  const older = await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [] });
  const newer = await createFinishedWorkout({ startedAt: at(2026, 12, 1), sets: [] });
  await startWorkout();
  expect((await getFinishedWorkouts()).map((w) => w.id)).toEqual([newer, older]);
});

test('getExerciseHistory trae las series completadas del ejercicio en entrenos terminados', async () => {
  const w1 = await createFinishedWorkout({
    startedAt: at(2026, 11, 1),
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'sentadilla', weightKg: 100, reps: 5 },
    ],
  });
  const w2 = await createFinishedWorkout({ startedAt: at(2026, 11, 8), sets: [{ exerciseId: 'press-banca', weightKg: 65, reps: 8 }] });
  await withActiveBenchSet();
  const h = await getExerciseHistory('press-banca');
  expect(h.exerciseId).toBe('press-banca');
  expect(h.workouts.map((w) => w.id).sort()).toEqual([w1, w2].sort());
  expect(h.sets.map((s) => s.weightKg).sort()).toEqual([60, 65]);
  expect((await getExerciseHistory('curl-barra')).sets).toEqual([]);
});

test('getExerciseActivity cuenta solo series de trabajo de entrenos terminados', async () => {
  await createFinishedWorkout({
    startedAt: at(2026, 11, 1),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'curl-barra', weightKg: 20, reps: 12, type: 'warmup' }, // solo calentamiento → no aparece
    ],
  });
  await createFinishedWorkout({ startedAt: at(2026, 11, 8), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await withActiveBenchSet(); // serie completada en el entreno en curso → no cuenta
  expect(await getExerciseActivity()).toEqual([
    { exerciseId: 'sentadilla', lastAt: at(2026, 11, 8) + 60_000, sets: 1 },
    { exerciseId: 'press-banca', lastAt: at(2026, 11, 1) + 180_000, sets: 2 },
  ]);
});

test('getWorkoutsSince trae los terminados desde una fecha con sus series', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 10, 1), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const recent = await createFinishedWorkout({ startedAt: at(2026, 12, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await withActiveBenchSet();
  const { workouts, sets } = await getWorkoutsSince(at(2026, 11, 1));
  expect(workouts.map((w) => w.id)).toEqual([recent]);
  expect(sets.map((s) => s.exerciseId)).toEqual(['sentadilla']);
  expect(await getWorkoutsSince(at(2027, 1, 1))).toEqual({ workouts: [], sets: [] });
});
