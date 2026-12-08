import Dexie, { type EntityTable } from 'dexie';
import type { BodyLog, Exercise, ProgressPhoto, Routine, Settings, Workout, WorkoutSet } from './types';

export class GymDB extends Dexie {
  declare exercises: EntityTable<Exercise, 'id'>;
  declare routines: EntityTable<Routine, 'id'>;
  declare workouts: EntityTable<Workout, 'id'>;
  declare sets: EntityTable<WorkoutSet, 'id'>;
  declare bodyLogs: EntityTable<BodyLog, 'id'>;
  declare photos: EntityTable<ProgressPhoto, 'id'>;
  declare settings: EntityTable<Settings, 'id'>;

  constructor(name = 'gym-app') {
    super(name);
    this.version(1).stores({
      exercises: 'id, name, primaryMuscle',
      routines: 'id, order',
      workouts: 'id, startedAt, status, routineId',
      sets: 'id, workoutId, [exerciseId+completedAt]',
      bodyLogs: 'id, date',
      photos: 'id, date',
      settings: 'id',
    });
  }
}

export const db = new GymDB();
