import type { Workout, WorkoutSet } from '../db/types';
import { estimate1RM, isWorkSet } from './stats';
import { toDisplay, type Unit } from './units';

type SessionRef = Pick<Workout, 'id' | 'startedAt'>;

export interface SessionPoint {
  workoutId: string;
  date: number;
  e1rmKg: number | null;
  maxWeightKg: number | null;
  volumeKg: number;
}

/** Un punto por entreno (de `workouts`) con al menos una serie de trabajo, del más antiguo al más reciente. */
export function sessionPoints(sets: WorkoutSet[], workouts: SessionRef[]): SessionPoint[] {
  const dates = new Map(workouts.map((w) => [w.id, w.startedAt]));
  const byWorkout = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    if (!isWorkSet(s) || !dates.has(s.workoutId)) continue;
    byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  }
  const points: SessionPoint[] = [];
  for (const [workoutId, work] of byWorkout) {
    const e1rms = work.map((s) => estimate1RM(s.weightKg, s.reps)).filter((e): e is number => e !== null);
    const maxWeight = Math.max(...work.map((s) => s.weightKg));
    points.push({
      workoutId,
      date: dates.get(workoutId)!,
      e1rmKg: e1rms.length ? Math.max(...e1rms) : null,
      maxWeightKg: maxWeight > 0 ? maxWeight : null,
      volumeKg: work.reduce((sum, s) => sum + s.weightKg * s.reps, 0),
    });
  }
  return points.sort((a, b) => a.date - b.date);
}

export type Metric = 'e1rm' | 'maxWeight' | 'volume';
/** Métricas de la gráfica, con una explicación corta para quien no conoce la jerga. */
export const METRICS: { id: Metric; label: string; hint: string }[] = [
  {
    id: 'e1rm',
    label: '1RM estimado',
    hint: 'El peso que podrías levantar una sola vez, calculado a partir de tus series (fórmula de Epley). Sirve para comparar sesiones con distintas repeticiones.',
  },
  { id: 'maxWeight', label: 'Peso máximo', hint: 'El mayor peso que usaste en una serie de trabajo de cada sesión.' },
  { id: 'volume', label: 'Volumen', hint: 'Peso × repeticiones, sumado en todas las series de trabajo de la sesión (el calentamiento no cuenta).' },
];

function metricKg(p: SessionPoint, metric: Metric): number | null {
  if (metric === 'e1rm') return p.e1rmKg;
  if (metric === 'maxWeight') return p.maxWeightKg;
  return p.volumeKg > 0 ? p.volumeKg : null;
}

export type RangeId = '1M' | '3M' | '1A' | 'todo';
export const RANGES: { id: RangeId; label: string }[] = [
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '1A', label: '1A' },
  { id: 'todo', label: 'Todo' },
];
const RANGE_MONTHS: Record<Exclude<RangeId, 'todo'>, number> = { '1M': 1, '3M': 3, '1A': 12 };

/**
 * Primer instante incluido en el rango (hora local); `-Infinity` para «Todo». Si el día no existe en el mes de
 * destino (31 de marzo − 1 mes) se usa el último día de ese mes, en vez de desbordar al mes siguiente.
 */
export function rangeStart(range: RangeId, now: number): number {
  if (range === 'todo') return -Infinity;
  const d = new Date(now);
  const target = new Date(d.getFullYear(), d.getMonth() - RANGE_MONTHS[range], 1, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return target.getTime();
}

export interface ChartPoint {
  t: number;
  value: number;
}

/** Serie para la gráfica en la unidad de visualización, sin sesiones fuera del rango ni sin valor. */
export function chartSeries(points: SessionPoint[], metric: Metric, range: RangeId, now: number, unit: Unit): ChartPoint[] {
  const from = rangeStart(range, now);
  return points.flatMap((p) => {
    const kg = metricKg(p, metric);
    return p.date >= from && kg !== null ? [{ t: p.date, value: toDisplay(kg, unit) }] : [];
  });
}

/** Dominio del eje X; con un solo punto se abre un día a cada lado para que no quede degenerado. */
export function timeDomain(series: ChartPoint[]): [number, number] {
  if (series.length === 0) return [0, 1];
  const first = series[0].t;
  const last = series[series.length - 1].t;
  return first === last ? [first - 86_400_000, last + 86_400_000] : [first, last];
}

/** Texto alternativo de la gráfica: último valor y cambio desde el primer punto del rango. */
export function describeTrend(series: ChartPoint[], format: (value: number) => string): string {
  if (series.length === 0) return 'Sin sesiones en este periodo';
  const latest = series[series.length - 1].value;
  if (series.length === 1) return `Último: ${format(latest)} · una sola sesión en el periodo`;
  const change = Math.round((latest - series[0].value) * 100) / 100;
  if (change === 0) return `Último: ${format(latest)} · sin cambios en el periodo`;
  return `Último: ${format(latest)} · ${change > 0 ? '+' : '−'}${format(Math.abs(change))} en el periodo`;
}

export interface SessionSets {
  workoutId: string;
  date: number;
  sets: WorkoutSet[];
}

/** Series completadas agrupadas por entreno, del más reciente al más antiguo y en orden dentro de cada uno. */
export function sessionsNewestFirst(sets: WorkoutSet[], workouts: SessionRef[]): SessionSets[] {
  const dates = new Map(workouts.map((w) => [w.id, w.startedAt]));
  const byWorkout = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    if (!s.completed || !dates.has(s.workoutId)) continue;
    byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  }
  return [...byWorkout]
    .map(([workoutId, list]) => ({ workoutId, date: dates.get(workoutId)!, sets: list.sort((a, b) => a.index - b.index) }))
    .sort((a, b) => b.date - a.date);
}

export interface ExerciseActivity {
  exerciseId: string;
  lastAt: number;
  sets: number;
}

/**
 * Ejercicios con series, del usado más recientemente al más antiguo. Las series sin `completedAt` no cuentan.
 * Quien llama ya pasa solo series de trabajo de entrenos terminados.
 */
export function exerciseActivity(sets: Pick<WorkoutSet, 'exerciseId' | 'completedAt'>[]): ExerciseActivity[] {
  const map = new Map<string, ExerciseActivity>();
  for (const { exerciseId, completedAt } of sets) {
    if (completedAt === undefined) continue;
    const a = map.get(exerciseId);
    if (a) {
      a.sets++;
      a.lastAt = Math.max(a.lastAt, completedAt);
    } else map.set(exerciseId, { exerciseId, lastAt: completedAt, sets: 1 });
  }
  return [...map.values()].sort((a, b) => b.lastAt - a.lastAt);
}
