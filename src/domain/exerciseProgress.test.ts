import type { WorkoutSet } from '../db/types';
import {
  chartSeries, describeTrend, exerciseActivity, rangeStart, sessionPoints, sessionsNewestFirst, timeDomain,
} from './exerciseProgress';
import { formatWeight } from './units';

const DAY = 86_400_000;
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
let n = 0;
const set = (workoutId: string, weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: `s${n++}`, workoutId, exerciseId: 'press-banca', index: n, weightKg, reps, type: 'normal', completed: true, completedAt: n, ...extra,
});

const workouts = [
  { id: 'w1', startedAt: at(2026, 9, 1) },
  { id: 'w2', startedAt: at(2026, 11, 20) },
  { id: 'w3', startedAt: at(2026, 12, 7) },
];
const sets = [
  set('w2', 70, 8),
  set('w2', 75, 5),
  set('w2', 40, 10, { type: 'warmup' }),
  set('w1', 60, 8),
  set('w3', 80, 3),
  set('w3', 90, 1, { completed: false }),
  set('w-en-curso', 100, 5),
];

test('sessionPoints calcula 1RM, peso máximo y volumen por entreno, en orden de fecha', () => {
  expect(sessionPoints(sets, workouts)).toEqual([
    { workoutId: 'w1', date: at(2026, 9, 1), e1rmKg: 76, maxWeightKg: 60, volumeKg: 480 },
    { workoutId: 'w2', date: at(2026, 11, 20), e1rmKg: 70 * (1 + 8 / 30), maxWeightKg: 75, volumeKg: 935 },
    { workoutId: 'w3', date: at(2026, 12, 7), e1rmKg: 88, maxWeightKg: 80, volumeKg: 240 },
  ]);
});

test('sessionPoints con peso corporal no tiene 1RM ni peso máximo', () => {
  expect(sessionPoints([set('w1', 0, 12)], workouts)).toEqual([
    { workoutId: 'w1', date: at(2026, 9, 1), e1rmKg: null, maxWeightKg: null, volumeKg: 0 },
  ]);
});

test('rangeStart resta meses en hora local', () => {
  const now = at(2026, 12, 8);
  expect(rangeStart('1M', now)).toBe(at(2026, 11, 8));
  expect(rangeStart('3M', now)).toBe(at(2026, 9, 8));
  expect(rangeStart('1A', now)).toBe(at(2025, 12, 8));
  expect(rangeStart('todo', now)).toBe(-Infinity);
});

test('rangeStart no desborda cuando el día no existe en el mes de destino', () => {
  expect(rangeStart('1M', at(2026, 3, 31))).toBe(at(2026, 2, 28));
  expect(rangeStart('3M', at(2026, 5, 31))).toBe(at(2026, 2, 28));
  expect(rangeStart('1M', at(2026, 1, 31))).toBe(at(2025, 12, 31));
  expect(rangeStart('1A', at(2028, 2, 29))).toBe(at(2027, 2, 28));
});

test('chartSeries filtra por rango y convierte a la unidad', () => {
  const points = sessionPoints(sets, workouts);
  const now = at(2026, 12, 8);
  expect(chartSeries(points, 'e1rm', '1M', now, 'kg')).toEqual([
    { t: at(2026, 11, 20), value: 88.67 },
    { t: at(2026, 12, 7), value: 88 },
  ]);
  expect(chartSeries(points, 'maxWeight', 'todo', now, 'kg').map((p) => p.value)).toEqual([60, 75, 80]);
  expect(chartSeries(points, 'volume', '3M', now, 'lb').map((p) => p.value)).toEqual([2061.3, 529.1]);
  expect(chartSeries(sessionPoints([set('w1', 0, 12)], workouts), 'volume', 'todo', now, 'kg')).toEqual([]);
});

test('timeDomain abre un día a cada lado si solo hay un punto', () => {
  expect(timeDomain([{ t: 10 * DAY, value: 1 }])).toEqual([9 * DAY, 11 * DAY]);
  expect(timeDomain([{ t: DAY, value: 1 }, { t: 5 * DAY, value: 2 }])).toEqual([DAY, 5 * DAY]);
  expect(timeDomain([])).toEqual([0, 1]);
});

test('describeTrend resume el último valor y el cambio', () => {
  const kg = (v: number) => formatWeight(v, 'kg');
  expect(describeTrend([{ t: 1, value: 76 }, { t: 2, value: 88.67 }], kg)).toBe('Último: 88,67 kg · +12,67 kg en el periodo');
  expect(describeTrend([{ t: 1, value: 80 }, { t: 2, value: 77.5 }], kg)).toBe('Último: 77,5 kg · −2,5 kg en el periodo');
  expect(describeTrend([{ t: 1, value: 80 }, { t: 2, value: 80 }], kg)).toBe('Último: 80 kg · sin cambios en el periodo');
  expect(describeTrend([{ t: 1, value: 80 }], kg)).toBe('Último: 80 kg · una sola sesión en el periodo');
  expect(describeTrend([], kg)).toBe('Sin sesiones en este periodo');
});

test('sessionsNewestFirst agrupa las series completadas por entreno', () => {
  const sessions = sessionsNewestFirst(sets, workouts);
  expect(sessions.map((s) => s.workoutId)).toEqual(['w3', 'w2', 'w1']);
  expect(sessions[0].sets.map((s) => s.weightKg)).toEqual([80]);
  expect(sessions[1].sets.map((s) => s.weightKg)).toEqual([70, 75, 40]);
});

test('exerciseActivity cuenta series y guarda la última fecha', () => {
  expect(
    exerciseActivity([
      { exerciseId: 'press-banca', completedAt: 5 },
      { exerciseId: 'press-banca', completedAt: 9 },
      { exerciseId: 'sentadilla', completedAt: 7 },
    ]),
  ).toEqual([
    { exerciseId: 'press-banca', lastAt: 9, sets: 2 },
    { exerciseId: 'sentadilla', lastAt: 7, sets: 1 },
  ]);
  expect(exerciseActivity([])).toEqual([]);
});

test('exerciseActivity ignora las series sin completedAt', () => {
  expect(
    exerciseActivity([
      { exerciseId: 'press-banca', completedAt: 4 },
      { exerciseId: 'press-banca', completedAt: undefined },
      { exerciseId: 'sentadilla', completedAt: undefined },
    ]),
  ).toEqual([{ exerciseId: 'press-banca', lastAt: 4, sets: 1 }]);
});
