import type { WorkoutSet } from '../db/types';

type SetLike = Pick<WorkoutSet, 'weightKg' | 'reps' | 'type' | 'completed'>;
export type RecordSet = SetLike & Pick<WorkoutSet, 'workoutId'>;

export function isWorkSet(s: Pick<WorkoutSet, 'type' | 'completed'>): boolean {
  return s.completed && s.type !== 'warmup';
}

export function estimate1RM(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

export function totalVolume(sets: SetLike[]): number {
  return sets.filter(isWorkSet).reduce((sum, s) => sum + s.weightKg * s.reps, 0);
}

export const RECORD_REPS = [1, 3, 5, 8, 10, 12] as const;

export interface ExerciseRecords {
  best1RM: number | null;
  /** Mejor peso levantado en una serie de al menos N repeticiones. */
  bestWeightForReps: Record<number, number | null>;
  bestSessionVolume: number | null;
}

export function computeRecords(sets: RecordSet[]): ExerciseRecords {
  let best1RM: number | null = null;
  const bestWeightForReps: Record<number, number | null> = {};
  for (const r of RECORD_REPS) bestWeightForReps[r] = null;
  const volumeBySession = new Map<string, number>();

  for (const s of sets.filter(isWorkSet)) {
    const e = estimate1RM(s.weightKg, s.reps);
    if (e !== null && (best1RM === null || e > best1RM)) best1RM = e;
    for (const r of RECORD_REPS) {
      const current = bestWeightForReps[r];
      if (s.reps >= r && s.weightKg > 0 && (current === null || s.weightKg > current)) bestWeightForReps[r] = s.weightKg;
    }
    volumeBySession.set(s.workoutId, (volumeBySession.get(s.workoutId) ?? 0) + s.weightKg * s.reps);
  }

  const volumes = [...volumeBySession.values()].filter((v) => v > 0);
  return { best1RM, bestWeightForReps, bestSessionVolume: volumes.length ? Math.max(...volumes) : null };
}

export type RecordHit =
  | { kind: '1rm'; valueKg: number }
  | { kind: 'reps'; reps: number; valueKg: number }
  | { kind: 'volume'; valueKg: number };

/** Récords de `current` que superan a todo `previous`. Sin historial previo no hay récords. */
export function findNewRecords(previous: RecordSet[], current: RecordSet[]): RecordHit[] {
  const before = computeRecords(previous);
  const now = computeRecords(current);
  const hits: RecordHit[] = [];

  if (before.best1RM !== null && now.best1RM !== null && now.best1RM > before.best1RM) {
    hits.push({ kind: '1rm', valueKg: now.best1RM });
  }
  let repsHit: RecordHit | null = null;
  for (const r of RECORD_REPS) {
    const b = before.bestWeightForReps[r];
    const n = now.bestWeightForReps[r];
    if (b !== null && n !== null && n > b) repsHit = { kind: 'reps', reps: r, valueKg: n };
  }
  if (repsHit) hits.push(repsHit);
  if (before.bestSessionVolume !== null && now.bestSessionVolume !== null && now.bestSessionVolume > before.bestSessionVolume) {
    hits.push({ kind: 'volume', valueKg: now.bestSessionVolume });
  }
  return hits;
}
