import { db } from './db';
import { SEED_EXERCISES } from './exercises-seed';
import { saveRoutine, validateRoutine } from './routines';
import { addTemplate } from './templates';
import { startWorkout } from './workouts';
import { ROUTINE_TEMPLATES } from '../domain/templates';
import { resetAndSeed } from '../test/db';
import { createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

test('las plantillas solo usan ejercicios precargados y son rutinas válidas', () => {
  const seedIds = new Set(SEED_EXERCISES.map((e) => e.id));
  for (const t of ROUTINE_TEMPLATES) {
    for (const r of t.routines) {
      for (const e of r.exercises) expect(seedIds, `${t.id} / ${r.name}: ${e.exerciseId}`).toContain(e.exerciseId);
      expect(validateRoutine(r)).toBeNull();
    }
  }
});

test('la regla de 5 kg coincide con la biblioteca: son justo los ejercicios de pierna con barra de las plantillas', () => {
  const seed = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
  const legs = new Set(['cuadriceps', 'isquios', 'gluteos', 'lumbares']);
  for (const e of ROUTINE_TEMPLATES.flatMap((t) => t.routines.flatMap((r) => r.exercises))) {
    const exercise = seed.get(e.exerciseId)!;
    const lowerBodyBarbell = exercise.equipment === 'barra' && legs.has(exercise.primaryMuscle);
    expect(e.incrementKg, e.exerciseId).toBe(lowerBodyBarbell ? 5 : 2.5);
  }
});

test('addTemplate crea las rutinas al final de la lista, en su orden', async () => {
  await createRoutineWith('Mía', []);
  const ids = await addTemplate('push-pull-legs');
  const all = await db.routines.orderBy('order').toArray();
  expect(all.map((r) => r.name)).toEqual(['Mía', 'Empuje', 'Tirón', 'Pierna']);
  expect(all.map((r) => r.order)).toEqual([0, 1, 2, 3]);
  expect(all.slice(1).map((r) => r.id)).toEqual(ids);
  expect(all[1].exercises[0]).toEqual({ exerciseId: 'press-banca', sets: 4, repMin: 6, repMax: 8, restSec: 150, incrementKg: 2.5 });
});

test('las rutinas creadas son normales: se editan y se entrenan', async () => {
  const [first] = await addTemplate('full-body-3');
  const routine = (await db.routines.get(first))!;
  await saveRoutine({ ...routine, name: 'Mi full body', exercises: routine.exercises.slice(0, 2) });
  expect(await db.routines.get(first)).toMatchObject({ name: 'Mi full body', exercises: routine.exercises.slice(0, 2) });
  const workoutId = await startWorkout(first);
  expect((await db.workouts.get(workoutId))?.name).toBe('Mi full body');
  expect(await db.sets.where('workoutId').equals(workoutId).count()).toBe(6); // 3 + 3 series
});

test('añadir la misma plantilla dos veces crea copias independientes', async () => {
  const a = await addTemplate('full-body-3');
  const b = await addTemplate('full-body-3');
  expect(new Set([...a, ...b]).size).toBe(4);
  expect((await db.routines.orderBy('order').toArray()).map((r) => r.name)).toEqual(['Full body A', 'Full body B', 'Full body A', 'Full body B']);
});

test('si falta un ejercicio en la biblioteca no crea nada', async () => {
  await db.exercises.delete('prensa');
  await expect(addTemplate('full-body-3')).rejects.toThrow('Faltan ejercicios de la plantilla en la biblioteca');
  expect(await db.routines.count()).toBe(0);
});
