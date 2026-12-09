import { db } from './db';
import { newId } from './id';
import { validateRoutine } from './routines';
import type { Routine } from './types';
import { ROUTINE_TEMPLATES, type RoutineTemplate } from '../domain/templates';

/**
 * Crea las rutinas de una plantilla al final de la lista (en su orden) y devuelve sus ids.
 * Son rutinas normales: se editan, se reordenan y se borran como cualquier otra.
 */
export async function addTemplate(templateId: RoutineTemplate['id']): Promise<string[]> {
  const template = ROUTINE_TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new Error('Plantilla no encontrada');
  return db.transaction('rw', db.routines, db.exercises, async () => {
    const ids = template.routines.flatMap((r) => r.exercises.map((e) => e.exerciseId));
    const found = await db.exercises.bulkGet(ids);
    if (found.some((e) => !e)) throw new Error('Faltan ejercicios de la plantilla en la biblioteca');
    const last = await db.routines.orderBy('order').last();
    const firstOrder = (last?.order ?? -1) + 1;
    const now = Date.now();
    const routines: Routine[] = template.routines.map((r, i) => ({
      id: newId(),
      name: r.name,
      order: firstOrder + i,
      createdAt: now,
      updatedAt: now,
      exercises: r.exercises.map((e) => ({ ...e })),
    }));
    for (const r of routines) {
      const error = validateRoutine(r);
      if (error) throw new Error(error);
    }
    await db.routines.bulkAdd(routines);
    return routines.map((r) => r.id);
  });
}
