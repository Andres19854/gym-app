import type { Workout, WorkoutSet } from '../db/types';
import { formatMonth, isoDate } from './format';

/** `ts` llevado al día `day` (`AAAA-MM-DD`, hora local) conservando la hora. `null` si el día no es válido. */
export function withDay(ts: number, day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const [year, month, date] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const t = new Date(ts);
  const out = new Date(year, month, date, t.getHours(), t.getMinutes(), t.getSeconds(), t.getMilliseconds());
  if (out.getFullYear() !== year || out.getMonth() !== month || out.getDate() !== date) return null;
  return out.getTime();
}

/**
 * Inicio más tardío posible para que un entreno de `duration` ms termine como mucho en `now`, sin bajar de la
 * medianoche del día de `startedAt` (hora local). Si el entreno ya cabe, devuelve `startedAt` tal cual.
 */
export function capStart(startedAt: number, duration: number, now: number): number {
  const d = new Date(startedAt);
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(midnight, Math.min(startedAt, now - Math.max(0, duration)));
}

export type DayChoice = { startedAt: number } | { error: string };

/**
 * Nuevo inicio al mover un entreno al día `day`: conserva la hora, pero si el día es hoy y el entreno (de `duration` ms)
 * terminaría después de `now`, adelanta el inicio para que acabe ahora (sin bajar de la medianoche de ese día).
 * Un día posterior a hoy es un error.
 */
export function startForDay(startedAt: number, day: string, now: number, duration = 0): DayChoice {
  const ts = withDay(startedAt, day);
  if (ts === null) return { error: 'Elige una fecha válida' };
  if (isoDate(ts) > isoDate(now)) return { error: 'La fecha no puede ser futura' };
  return { startedAt: capStart(ts, duration, now) };
}

export interface ShiftedTimes {
  startedAt: number;
  endedAt?: number;
  sets: { id: string; completedAt: number }[];
}

/** Desplaza inicio, fin y `completedAt` de las series la misma cantidad para que el entreno empiece en `newStartedAt`. */
export function shiftWorkoutTimes(
  workout: Pick<Workout, 'startedAt' | 'endedAt'>,
  sets: Pick<WorkoutSet, 'id' | 'completedAt'>[],
  newStartedAt: number,
): ShiftedTimes {
  const delta = newStartedAt - workout.startedAt;
  return {
    startedAt: newStartedAt,
    endedAt: workout.endedAt === undefined ? undefined : workout.endedAt + delta,
    sets: sets.flatMap((s) => (s.completedAt === undefined ? [] : [{ id: s.id, completedAt: s.completedAt + delta }])),
  };
}

export interface MonthGroup<T> {
  key: string;
  title: string;
  items: T[];
}

/** Agrupa por mes (local), del más reciente al más antiguo; dentro de cada mes, también del más reciente. */
export function groupByMonth<T extends { startedAt: number }>(items: T[]): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  for (const item of [...items].sort((a, b) => b.startedAt - a.startedAt)) {
    const d = new Date(item.startedAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, title: formatMonth(item.startedAt), items: [item] });
  }
  return groups;
}
