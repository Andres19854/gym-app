import { db } from './db';
import {
  createRoutine, deleteRoutine, duplicateRoutine, makeRoutineExercise, moveRoutine, saveRoutine, validateRoutine,
} from './routines';
import type { RoutineExercise } from './types';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

const ex = (exerciseId: string, extra: Partial<RoutineExercise> = {}): RoutineExercise => ({
  exerciseId, sets: 3, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5, ...extra,
});
const names = async () => (await db.routines.orderBy('order').toArray()).map((r) => r.name);

test('createRoutine asigna un orden creciente', async () => {
  const a = await createRoutine('A');
  const b = await createRoutine('B');
  expect((await db.routines.get(a))?.order).toBe(0);
  expect((await db.routines.get(b))?.order).toBe(1);
  expect((await db.routines.get(a))?.exercises).toEqual([]);
});

test('validateRoutine', () => {
  expect(validateRoutine({ name: ' ', exercises: [] })).toBe('Ponle un nombre a la rutina');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { sets: 0 })] })).toBe('Cada ejercicio necesita entre 1 y 20 series');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { repMin: 12, repMax: 8 })] })).toBe('El rango de repeticiones no es válido');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { restSec: 1000 })] })).toBe('El descanso debe estar entre 0 y 900 segundos');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { incrementKg: -1 })] })).toBe('El incremento no puede ser negativo');
  expect(validateRoutine({ name: 'A', exercises: [ex('a'), ex('a')] })).toBe('Un ejercicio no puede repetirse en la misma rutina');
  expect(validateRoutine({ name: 'A', exercises: [ex('a'), ex('b')] })).toBeNull();
});

test('saveRoutine limpia el nombre y rechaza rutinas no válidas', async () => {
  const id = await createRoutine();
  const r = (await db.routines.get(id))!;
  await saveRoutine({ ...r, name: '  Pierna  ', exercises: [ex('sentadilla')] });
  expect(await db.routines.get(id)).toMatchObject({ name: 'Pierna', exercises: [ex('sentadilla')] });
  await expect(saveRoutine({ ...r, name: '' })).rejects.toThrow('Ponle un nombre');
});

test('duplicateRoutine copia los ejercicios al final de la lista', async () => {
  const id = await createRoutine('Empuje');
  await db.routines.update(id, { exercises: [ex('press-banca')] });
  const copyId = await duplicateRoutine(id);
  expect(await db.routines.get(copyId)).toMatchObject({ name: 'Empuje (copia)', order: 1, exercises: [ex('press-banca')] });
});

test('moveRoutine intercambia el orden y respeta los extremos', async () => {
  const a = await createRoutine('A');
  await createRoutine('B');
  const c = await createRoutine('C');
  await moveRoutine(c, -1);
  expect(await names()).toEqual(['A', 'C', 'B']);
  await moveRoutine(a, -1);
  expect(await names()).toEqual(['A', 'C', 'B']);
});

test('deleteRoutine', async () => {
  const id = await createRoutine('A');
  await deleteRoutine(id);
  expect(await db.routines.count()).toBe(0);
});

test('makeRoutineExercise usa los valores por defecto de los ajustes', () => {
  expect(makeRoutineExercise('x', { defaultRestSec: 120, defaultIncrementKg: 5 })).toEqual({
    exerciseId: 'x', sets: 3, repMin: 8, repMax: 12, restSec: 120, incrementKg: 5,
  });
});
