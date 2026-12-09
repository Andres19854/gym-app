import { db } from './db';
import { newId } from './id';
import type { Workout } from './types';
import { capStart, shiftWorkoutTimes } from '../domain/history';

async function requireFinished(workoutId: string): Promise<Workout> {
  const w = await db.workouts.get(workoutId);
  if (!w) throw new Error('Entreno no encontrado');
  if (w.status !== 'finished') throw new Error('Solo se pueden editar entrenos terminados');
  return w;
}

/**
 * Mueve un entreno terminado para que empiece en `newStartedAt`; fin y series se desplazan lo mismo. Si así
 * acabaría después de `now`, el inicio se adelanta (sin bajar de la medianoche del día elegido).
 */
export async function changeWorkoutDate(workoutId: string, newStartedAt: number, now: number = Date.now()): Promise<void> {
  if (!Number.isFinite(newStartedAt)) throw new Error('Fecha no válida');
  if (newStartedAt > now) throw new Error('La fecha no puede ser futura');
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireFinished(workoutId);
    const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
    const start = capStart(newStartedAt, (w.endedAt ?? w.startedAt) - w.startedAt, now);
    const shifted = shiftWorkoutTimes(w, sets, start);
    await db.workouts.update(workoutId, { startedAt: shifted.startedAt, endedAt: shifted.endedAt });
    await db.sets.bulkUpdate(shifted.sets.map((s) => ({ key: s.id, changes: { completedAt: s.completedAt } })));
  });
}

/** Añade una serie ya completada a un ejercicio de un entreno terminado, copiando la última. */
export async function addCompletedSet(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireFinished(workoutId);
    if (!w.exercises.some((e) => e.exerciseId === exerciseId)) throw new Error('Ejercicio no encontrado en el entreno');
    const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
    const mine = sets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.index - b.index);
    const last = mine[mine.length - 1];
    await db.sets.add({
      id: newId(),
      workoutId,
      exerciseId,
      index: (last?.index ?? -1) + 1,
      weightKg: last?.weightKg ?? 0,
      reps: last?.reps ?? 8,
      type: 'normal',
      completed: true,
      completedAt: Math.max(w.startedAt, ...sets.map((s) => s.completedAt ?? 0)) + 1000,
    });
  });
}

/** Borra una serie de un entreno terminado. */
export async function deleteFinishedSet(id: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const s = await db.sets.get(id);
    if (!s) return;
    await requireFinished(s.workoutId);
    await db.sets.delete(id);
  });
}
