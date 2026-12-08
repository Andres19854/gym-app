import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './id';
import type { Routine, RoutineExercise, Settings } from './types';

export function makeRoutineExercise(
  exerciseId: string,
  settings: Pick<Settings, 'defaultRestSec' | 'defaultIncrementKg'>,
): RoutineExercise {
  return { exerciseId, sets: 3, repMin: 8, repMax: 12, restSec: settings.defaultRestSec, incrementKg: settings.defaultIncrementKg };
}

export async function createRoutine(name = 'Nueva rutina'): Promise<string> {
  const id = newId();
  const now = Date.now();
  const last = await db.routines.orderBy('order').last();
  await db.routines.add({ id, name, order: (last?.order ?? -1) + 1, createdAt: now, updatedAt: now, exercises: [] });
  return id;
}

export function validateRoutine(r: Pick<Routine, 'name' | 'exercises'>): string | null {
  if (!r.name.trim()) return 'Ponle un nombre a la rutina';
  const seen = new Set<string>();
  for (const e of r.exercises) {
    if (seen.has(e.exerciseId)) return 'Un ejercicio no puede repetirse en la misma rutina';
    seen.add(e.exerciseId);
    if (!Number.isInteger(e.sets) || e.sets < 1 || e.sets > 20) return 'Cada ejercicio necesita entre 1 y 20 series';
    if (e.repMin < 1 || e.repMax < e.repMin) return 'El rango de repeticiones no es válido';
    if (e.restSec < 0 || e.restSec > 900) return 'El descanso debe estar entre 0 y 900 segundos';
    if (e.incrementKg < 0) return 'El incremento no puede ser negativo';
  }
  return null;
}

export async function saveRoutine(routine: Routine): Promise<void> {
  const error = validateRoutine(routine);
  if (error) throw new Error(error);
  await db.routines.put({ ...routine, name: routine.name.trim(), updatedAt: Date.now() });
}

export async function deleteRoutine(id: string): Promise<void> {
  await db.routines.delete(id);
}

export async function duplicateRoutine(id: string): Promise<string> {
  const original = await db.routines.get(id);
  if (!original) throw new Error('Rutina no encontrada');
  const copyId = await createRoutine(`${original.name} (copia)`);
  await db.routines.update(copyId, { exercises: original.exercises.map((e) => ({ ...e })) });
  return copyId;
}

export async function moveRoutine(id: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.routines, async () => {
    const list = await db.routines.orderBy('order').toArray();
    const i = list.findIndex((r) => r.id === id);
    const j = i + dir;
    if (i === -1 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await Promise.all(list.map((r, order) => db.routines.update(r.id, { order })));
  });
}

export function useRoutines(): Routine[] | undefined {
  return useLiveQuery(() => db.routines.orderBy('order').toArray(), []);
}
