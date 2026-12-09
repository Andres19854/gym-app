import Dexie from 'dexie';
import { db } from './db';
import { newId } from './id';
import { getSettings } from './settings';
import type { Workout, WorkoutExercise, WorkoutSet } from './types';
import { isWorkSet } from '../domain/stats';
import { isValidReps, isValidRpe, isValidWeight } from '../domain/validation';
import { moveItem, normalizeSupersets, toggleSupersetWithNext } from '../domain/supersets';

export type SetPatch = Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'type' | 'rpe'>>;

const byIndex = (a: WorkoutSet, b: WorkoutSet) => a.index - b.index;

async function requireWorkout(id: string): Promise<Workout> {
  const w = await db.workouts.get(id);
  if (!w) throw new Error('Entreno no encontrado');
  return w;
}

async function exerciseSets(workoutId: string, exerciseId: string): Promise<WorkoutSet[]> {
  const sets = await db.sets.where('workoutId').equals(workoutId).filter((s) => s.exerciseId === exerciseId).toArray();
  return sets.sort(byIndex);
}

export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('in_progress').first();
}

export async function getWorkoutSets(workoutId: string): Promise<WorkoutSet[]> {
  return (await db.sets.where('workoutId').equals(workoutId).toArray()).sort(byIndex);
}

export async function getLastSessionSets(exerciseId: string, excludeWorkoutId?: string): Promise<WorkoutSet[]> {
  const latest = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter((s) => s.workoutId !== excludeWorkoutId)
    .first();
  if (!latest) return [];
  return (await exerciseSets(latest.workoutId, exerciseId)).filter((s) => s.completed);
}

export async function getSetsBefore(exerciseId: string, beforeTs: number): Promise<WorkoutSet[]> {
  return db.sets.where('[exerciseId+completedAt]').between([exerciseId, 0], [exerciseId, beforeTs], true, false).toArray();
}

export async function getLastFinishedRoutineId(): Promise<string | undefined> {
  const w = await db.workouts
    .orderBy('startedAt')
    .reverse()
    .filter((x) => x.status === 'finished' && !!x.routineId)
    .first();
  return w?.routineId;
}

/** Crea `count` series (o tantas como la última sesión, mínimo 3, si count = 0) rellenas con la última sesión. */
async function buildSets(
  workoutId: string,
  exerciseId: string,
  count: number,
  fallback: { weightKg: number; reps: number },
): Promise<WorkoutSet[]> {
  const previous = await getLastSessionSets(exerciseId, workoutId);
  const n = count > 0 ? count : Math.max(previous.length, 3);
  return Array.from({ length: n }, (_, index) => {
    const p = previous[index] ?? previous[previous.length - 1];
    return {
      id: newId(),
      workoutId,
      exerciseId,
      index,
      weightKg: p?.weightKg ?? fallback.weightKg,
      reps: p?.reps ?? fallback.reps,
      type: previous[index]?.type ?? 'normal',
      completed: false,
    };
  });
}

export async function startWorkout(routineId?: string): Promise<string> {
  return db.transaction('rw', [db.workouts, db.sets, db.routines], async () => {
    if (await getActiveWorkout()) throw new Error('Ya hay un entreno en curso');
    const routine = routineId ? await db.routines.get(routineId) : undefined;
    if (routineId && !routine) throw new Error('Rutina no encontrada');
    const id = newId();
    const exercises: WorkoutExercise[] = (routine?.exercises ?? []).map((e) => ({
      exerciseId: e.exerciseId,
      repMin: e.repMin,
      repMax: e.repMax,
      restSec: e.restSec,
      incrementKg: e.incrementKg,
      supersetGroup: e.supersetGroup,
    }));
    await db.workouts.add({ id, routineId: routine?.id, name: routine?.name ?? 'Entreno libre', startedAt: Date.now(), status: 'in_progress', exercises });
    for (const e of routine?.exercises ?? []) {
      await db.sets.bulkAdd(await buildSets(id, e.exerciseId, e.sets, { weightKg: e.targetWeightKg ?? 0, reps: e.repMin }));
    }
    return id;
  });
}

export async function addExerciseToWorkout(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets, db.settings], async () => {
    const w = await requireWorkout(workoutId);
    if (w.exercises.some((e) => e.exerciseId === exerciseId)) throw new Error('Ese ejercicio ya está en el entreno');
    const s = await getSettings();
    const entry: WorkoutExercise = { exerciseId, repMin: 8, repMax: 12, restSec: s.defaultRestSec, incrementKg: s.defaultIncrementKg };
    await db.workouts.update(workoutId, { exercises: [...w.exercises, entry] });
    await db.sets.bulkAdd(await buildSets(workoutId, exerciseId, 0, { weightKg: 0, reps: entry.repMin }));
  });
}

export async function removeExerciseFromWorkout(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireWorkout(workoutId);
    await db.sets.bulkDelete((await exerciseSets(workoutId, exerciseId)).map((s) => s.id));
    await db.workouts.update(workoutId, { exercises: normalizeSupersets(w.exercises.filter((e) => e.exerciseId !== exerciseId)) });
  });
}

export async function moveExerciseInWorkout(workoutId: string, exerciseId: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await requireWorkout(workoutId);
    const index = w.exercises.findIndex((e) => e.exerciseId === exerciseId);
    await db.workouts.update(workoutId, { exercises: normalizeSupersets(moveItem(w.exercises, index, dir)) });
  });
}

export async function replaceExerciseInWorkout(workoutId: string, oldExerciseId: string, newExerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireWorkout(workoutId);
    if (w.exercises.some((e) => e.exerciseId === newExerciseId)) throw new Error('Ese ejercicio ya está en el entreno');
    const entry = w.exercises.find((e) => e.exerciseId === oldExerciseId);
    if (!entry) throw new Error('Ejercicio no encontrado en el entreno');
    const old = await exerciseSets(workoutId, oldExerciseId);
    await db.sets.bulkDelete(old.map((s) => s.id));
    await db.workouts.update(workoutId, {
      exercises: w.exercises.map((e) => (e.exerciseId === oldExerciseId ? { ...e, exerciseId: newExerciseId, note: undefined } : e)),
    });
    await db.sets.bulkAdd(await buildSets(workoutId, newExerciseId, old.length || 3, { weightKg: 0, reps: entry.repMin }));
  });
}

export async function setExerciseNote(workoutId: string, exerciseId: string, note: string): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await requireWorkout(workoutId);
    const clean = note.trim() || undefined;
    await db.workouts.update(workoutId, {
      exercises: w.exercises.map((e) => (e.exerciseId === exerciseId ? { ...e, note: clean } : e)),
    });
  });
}

export async function toggleWorkoutSuperset(workoutId: string, index: number): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await requireWorkout(workoutId);
    await db.workouts.update(workoutId, { exercises: toggleSupersetWithNext(w.exercises, index, newId) });
  });
}

export async function addSet(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const sets = await exerciseSets(workoutId, exerciseId);
    const last = sets[sets.length - 1];
    await db.sets.add({
      id: newId(), workoutId, exerciseId, index: (last?.index ?? -1) + 1,
      weightKg: last?.weightKg ?? 0, reps: last?.reps ?? 8, type: 'normal', completed: false,
    });
  });
}

export async function removeLastSet(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const sets = await exerciseSets(workoutId, exerciseId);
    const last = sets[sets.length - 1];
    if (last) await db.sets.delete(last.id);
  });
}

export async function updateSet(id: string, patch: SetPatch): Promise<void> {
  if (patch.weightKg !== undefined && !isValidWeight(patch.weightKg)) throw new Error('Peso no válido');
  if (patch.reps !== undefined && !isValidReps(patch.reps)) throw new Error('Repeticiones no válidas');
  if (patch.rpe !== undefined && !isValidRpe(patch.rpe)) throw new Error('RPE no válido');
  await db.sets.update(id, patch);
}

export async function toggleSetComplete(id: string): Promise<boolean> {
  return db.transaction('rw', db.sets, async () => {
    const s = await db.sets.get(id);
    if (!s) throw new Error('Serie no encontrada');
    const completed = !s.completed;
    await db.sets.update(id, { completed, completedAt: completed ? Date.now() : undefined });
    if (completed && s.weightKg > 0 && s.type !== 'warmup') {
      // Para no reescribir el peso en cada serie: lo copia a las siguientes pendientes que siguen sin peso.
      // Los calentamientos ni dan ni reciben el peso (no es el de trabajo).
      const later = await db.sets.where('workoutId').equals(s.workoutId)
        .filter((o) => o.exerciseId === s.exerciseId && o.index > s.index && o.type !== 'warmup' && !o.completed && !(o.weightKg > 0))
        .primaryKeys();
      await db.sets.bulkUpdate(later.map((key) => ({ key, changes: { weightKg: s.weightKg } })));
    }
    return completed;
  });
}

export async function finishWorkout(workoutId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    await requireWorkout(workoutId);
    await db.sets.where('workoutId').equals(workoutId).filter((s) => !s.completed).delete();
    await db.workouts.update(workoutId, { status: 'finished', endedAt: Date.now() });
  });
}

export async function discardWorkout(workoutId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    await db.sets.where('workoutId').equals(workoutId).delete();
    await db.workouts.delete(workoutId);
  });
}

export async function updateRoutineFromWorkout(workoutId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets, db.routines], async () => {
    const w = await requireWorkout(workoutId);
    if (!w.routineId) return;
    const routine = await db.routines.get(w.routineId);
    if (!routine) return;
    const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
    const exercises = routine.exercises.map((re) => {
      const work = sets.filter((s) => s.exerciseId === re.exerciseId && isWorkSet(s));
      return work.length === 0 ? re : { ...re, targetWeightKg: Math.max(...work.map((s) => s.weightKg)) };
    });
    await db.routines.update(routine.id, { exercises, updatedAt: Date.now() });
  });
}
