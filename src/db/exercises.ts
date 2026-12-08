import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './id';
import type { Equipment, Exercise, Muscle } from './types';
import { normalizeText } from '../domain/format';

export interface ExerciseInput {
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  notes?: string;
}

function cleanName(name: string): string {
  const n = name.trim();
  if (!n) throw new Error('El nombre no puede estar vacío');
  return n;
}

export async function createExercise(input: ExerciseInput): Promise<string> {
  const id = newId();
  await db.exercises.add({ ...input, name: cleanName(input.name), id, isCustom: true, archived: false });
  return id;
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<void> {
  const ex = await db.exercises.get(id);
  if (!ex) throw new Error('Ejercicio no encontrado');
  if (!ex.isCustom) throw new Error('Los ejercicios precargados no se pueden editar');
  await db.exercises.put({ ...ex, ...input, name: cleanName(input.name) });
}

export async function setExerciseArchived(id: string, archived: boolean): Promise<void> {
  await db.exercises.update(id, { archived });
}

export async function exerciseHasHistory(id: string): Promise<boolean> {
  return (await db.sets.filter((s) => s.exerciseId === id).count()) > 0;
}

export async function deleteExercise(id: string): Promise<void> {
  await db.transaction('rw', db.exercises, db.sets, db.routines, async () => {
    const ex = await db.exercises.get(id);
    if (!ex) return;
    if (!ex.isCustom) throw new Error('Los ejercicios precargados no se pueden borrar, solo archivar');
    if (await exerciseHasHistory(id)) throw new Error('Este ejercicio tiene historial: archívalo en lugar de borrarlo');
    for (const r of await db.routines.toArray()) {
      if (r.exercises.some((e) => e.exerciseId === id)) {
        await db.routines.put({ ...r, exercises: r.exercises.filter((e) => e.exerciseId !== id) });
      }
    }
    await db.exercises.delete(id);
  });
}

export function sortByName(list: Exercise[]): Exercise[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function filterExercises(list: Exercise[], query: string, muscle: Muscle | ''): Exercise[] {
  const q = normalizeText(query.trim());
  return list.filter(
    (e) =>
      (!muscle || e.primaryMuscle === muscle || e.secondaryMuscles.includes(muscle)) &&
      (!q || normalizeText(e.name).includes(q)),
  );
}

export function useExercises(includeArchived = false): Exercise[] | undefined {
  return useLiveQuery(
    async () => sortByName((await db.exercises.toArray()).filter((e) => includeArchived || !e.archived)),
    [includeArchived],
  );
}

export function useExerciseMap(): Map<string, Exercise> | undefined {
  return useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), []);
}
