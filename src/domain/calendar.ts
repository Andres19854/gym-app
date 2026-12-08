import { isoDate } from './format';

/** Mes de calendario; `month` va de 0 (enero) a 11 (diciembre). */
export interface MonthRef {
  year: number;
  month: number;
}

export function monthOf(ts: number): MonthRef {
  const d = new Date(ts);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function addMonths(m: MonthRef, delta: number): MonthRef {
  return monthOf(new Date(m.year, m.month + delta, 1).getTime());
}

export function sameMonth(a: MonthRef, b: MonthRef): boolean {
  return a.year === b.year && a.month === b.month;
}

export function monthStart(m: MonthRef): number {
  return new Date(m.year, m.month, 1).getTime();
}

/** Semanas de lunes a domingo con la medianoche local de cada día del mes; `null` en los huecos. */
export function monthGrid(m: MonthRef): (number | null)[][] {
  const daysInMonth = new Date(m.year, m.month + 1, 0).getDate();
  const lead = (new Date(m.year, m.month, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(new Date(m.year, m.month, day).getTime());
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Entrenos por día (`AAAA-MM-DD`, hora local), cada lista en orden de inicio. */
export function workoutsByDay<T extends { startedAt: number }>(workouts: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    const key = isoDate(w.startedAt);
    map.set(key, [...(map.get(key) ?? []), w]);
  }
  return map;
}
