import type { Exercise, Muscle, Workout, WorkoutSet } from '../db/types';
import { startOfWeek } from './schedule';
import { isWorkSet } from './stats';

export const VOLUME_WEEKS = 8;
export const PRIMARY_SHARE = 1;
export const SECONDARY_SHARE = 0.5;
export const VOLUME_RULE =
  'Cada serie de trabajo completada cuenta 1 para el músculo principal y 0,5 para cada secundario. El calentamiento no cuenta.';

/** Lunes (00:00 local) de las últimas `count` semanas, de la más antigua a la actual. */
export function lastWeekStarts(now: number, count: number): number[] {
  const current = startOfWeek(now);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(current);
    d.setDate(d.getDate() - 7 * (count - 1 - i));
    return d.getTime();
  });
}

export interface MuscleWeeks {
  muscle: Muscle;
  perWeek: number[];
  total: number;
}

export interface WeeklyVolumeInput {
  now: number;
  weeks?: number;
  workouts: Pick<Workout, 'id' | 'startedAt'>[];
  sets: Pick<WorkoutSet, 'workoutId' | 'exerciseId' | 'type' | 'completed'>[];
  exercises: Map<string, Pick<Exercise, 'primaryMuscle' | 'secondaryMuscles'>>;
}

/** Series de trabajo por músculo y semana. Filas con algún valor, de más a menos series en total. */
export function weeklyMuscleSets(input: WeeklyVolumeInput): { weekStarts: number[]; rows: MuscleWeeks[] } {
  const weekStarts = lastWeekStarts(input.now, input.weeks ?? VOLUME_WEEKS);
  const weekOfWorkout = new Map(input.workouts.map((w) => [w.id, weekStarts.indexOf(startOfWeek(w.startedAt))]));
  const rows = new Map<Muscle, number[]>();
  const add = (muscle: Muscle, week: number, share: number) => {
    const perWeek = rows.get(muscle) ?? weekStarts.map(() => 0);
    perWeek[week] += share;
    rows.set(muscle, perWeek);
  };
  for (const s of input.sets) {
    const week = weekOfWorkout.get(s.workoutId) ?? -1;
    const exercise = input.exercises.get(s.exerciseId);
    if (week === -1 || !exercise || !isWorkSet(s)) continue;
    add(exercise.primaryMuscle, week, PRIMARY_SHARE);
    for (const m of exercise.secondaryMuscles) if (m !== exercise.primaryMuscle) add(m, week, SECONDARY_SHARE);
  }
  return {
    weekStarts,
    rows: [...rows]
      .map(([muscle, perWeek]) => ({ muscle, perWeek, total: perWeek.reduce((a, b) => a + b, 0) }))
      .sort((a, b) => b.total - a.total || a.muscle.localeCompare(b.muscle)),
  };
}

/** Nivel de intensidad de 0 (nada) a 4 (el máximo de la tabla) para colorear cada celda. */
export function heatLevel(value: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4))) as 1 | 2 | 3 | 4;
}
