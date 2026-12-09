import Dexie from 'dexie';
import { db } from './db';
import type { Workout, WorkoutSet } from './types';
import { exerciseActivity, type ExerciseActivity } from '../domain/exerciseProgress';
import { isWorkSet } from '../domain/stats';

/** Entrenos terminados, del más reciente al más antiguo. */
export async function getFinishedWorkouts(): Promise<Workout[]> {
  return db.workouts.orderBy('startedAt').reverse().filter((w) => w.status === 'finished').toArray();
}

export interface ExerciseHistory {
  exerciseId: string;
  workouts: Workout[];
  sets: WorkoutSet[];
}

/** Series completadas de un ejercicio en entrenos terminados, junto con esos entrenos. */
export async function getExerciseHistory(exerciseId: string): Promise<ExerciseHistory> {
  const all = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .filter((s) => s.completed)
    .toArray();
  const ids = [...new Set(all.map((s) => s.workoutId))];
  const workouts = (await db.workouts.bulkGet(ids)).filter((w): w is Workout => w?.status === 'finished');
  const finished = new Set(workouts.map((w) => w.id));
  return { exerciseId, workouts, sets: all.filter((s) => finished.has(s.workoutId)) };
}

/** Ejercicios con series de trabajo en entrenos terminados, del usado más recientemente al más antiguo. */
export async function getExerciseActivity(): Promise<ExerciseActivity[]> {
  const finished = new Set(await db.workouts.where('status').equals('finished').primaryKeys());
  // Solo las series completadas tienen `completedAt` y, por tanto, están en este índice.
  const sets = await db.sets
    .orderBy('[exerciseId+completedAt]')
    .filter((s) => isWorkSet(s) && finished.has(s.workoutId))
    .toArray();
  return exerciseActivity(sets);
}

/** Entrenos terminados desde `fromTs` y sus series. */
export async function getWorkoutsSince(fromTs: number): Promise<{ workouts: Workout[]; sets: WorkoutSet[] }> {
  const workouts = await db.workouts.where('startedAt').aboveOrEqual(fromTs).filter((w) => w.status === 'finished').toArray();
  const sets = workouts.length ? await db.sets.where('workoutId').anyOf(workouts.map((w) => w.id)).toArray() : [];
  return { workouts, sets };
}
