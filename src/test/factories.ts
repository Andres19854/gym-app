import { db } from '../db/db';
import { newId } from '../db/id';
import { createRoutine } from '../db/routines';
import type { RoutineExercise, SetType } from '../db/types';

export async function createRoutineWith(
  name: string,
  exercises: (Partial<RoutineExercise> & { exerciseId: string })[],
): Promise<string> {
  const id = await createRoutine(name);
  await db.routines.update(id, {
    exercises: exercises.map((e) => ({ sets: 3, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5, ...e })),
  });
  return id;
}

export interface FactorySet {
  exerciseId: string;
  weightKg: number;
  reps: number;
  type?: SetType;
}

export async function createFinishedWorkout(opts: { startedAt: number; routineId?: string; sets: FactorySet[] }): Promise<string> {
  const id = newId();
  const exerciseIds = [...new Set(opts.sets.map((s) => s.exerciseId))];
  await db.workouts.add({
    id,
    routineId: opts.routineId,
    name: 'Entreno de prueba',
    startedAt: opts.startedAt,
    endedAt: opts.startedAt + 3_600_000,
    status: 'finished',
    exercises: exerciseIds.map((exerciseId) => ({ exerciseId, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5 })),
  });
  const counters = new Map<string, number>();
  await db.sets.bulkAdd(
    opts.sets.map((s, i) => {
      const index = counters.get(s.exerciseId) ?? 0;
      counters.set(s.exerciseId, index + 1);
      return {
        id: newId(), workoutId: id, exerciseId: s.exerciseId, index, weightKg: s.weightKg, reps: s.reps,
        type: s.type ?? 'normal', completed: true, completedAt: opts.startedAt + (i + 1) * 60_000,
      };
    }),
  );
  return id;
}
