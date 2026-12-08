import type { Equipment, WorkoutSet } from '../db/types';

export interface Suggestion {
  kind: 'increase' | 'keep';
  weightKg: number;
  reps: number;
}

export interface ProgressionInput {
  lastSets: Pick<WorkoutSet, 'weightKg' | 'reps' | 'type' | 'completed'>[];
  repMin: number;
  repMax: number;
  incrementKg: number;
  equipment: Equipment;
  barKg: number;
  platesKg: number[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function suggestProgression(input: ProgressionInput): Suggestion | null {
  const work = input.lastSets.filter((s) => s.completed && (s.type === 'normal' || s.type === 'failure'));
  if (work.length === 0) return null;

  const top = Math.max(...work.map((s) => s.weightKg));
  const topSets = work.filter((s) => s.weightKg === top);

  // Peso corporal / sin carga: nunca subimos el peso, solo repeticiones.
  if (top === 0) {
    const minRepsBw = Math.min(...topSets.map((s) => s.reps));
    const reps = topSets.every((s) => s.reps >= input.repMax) ? input.repMax + 1 : Math.min(input.repMax, Math.max(input.repMin, minRepsBw + 1));
    return { kind: 'keep', weightKg: 0, reps };
  }

  if (topSets.every((s) => s.reps >= input.repMax)) {
    let next = top + input.incrementKg;
    if (input.equipment === 'barra' && input.platesKg.length > 0) {
      const step = 2 * Math.min(...input.platesKg);
      next = input.barKg + Math.ceil((next - input.barKg) / step - 1e-9) * step;
    }
    return { kind: 'increase', weightKg: round2(next), reps: input.repMin };
  }

  const minReps = Math.min(...topSets.map((s) => s.reps));
  return { kind: 'keep', weightKg: top, reps: Math.min(input.repMax, Math.max(input.repMin, minReps + 1)) };
}

export function applySuggestion(
  sets: Pick<WorkoutSet, 'id' | 'type' | 'completed'>[],
  suggestion: Suggestion,
): { id: string; weightKg: number; reps: number }[] {
  return sets
    .filter((s) => !s.completed && s.type !== 'warmup')
    .map((s) => ({ id: s.id, weightKg: suggestion.weightKg, reps: suggestion.reps }));
}
