import { heatLevel, lastWeekStarts, weeklyMuscleSets } from './muscleVolume';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const now = at(2026, 12, 9); // miércoles

const exercises = new Map([
  ['press-banca', { primaryMuscle: 'pecho' as const, secondaryMuscles: ['triceps' as const, 'hombros' as const] }],
  ['curl', { primaryMuscle: 'biceps' as const, secondaryMuscles: [] }],
]);
const work = (workoutId: string, exerciseId: string, type: 'normal' | 'warmup' = 'normal', completed = true) => ({
  workoutId, exerciseId, type, completed,
});

test('lastWeekStarts devuelve los lunes de las últimas semanas, terminando en la actual', () => {
  expect(lastWeekStarts(now, 3)).toEqual([at(2026, 11, 23, 0), at(2026, 11, 30, 0), at(2026, 12, 7, 0)]);
  // cruza los cambios de hora de Europa/Madrid (29 mar y 25 oct de 2026) sin desfasarse
  expect(lastWeekStarts(at(2026, 10, 28), 2)).toEqual([at(2026, 10, 19, 0), at(2026, 10, 26, 0)]);
  expect(lastWeekStarts(at(2026, 4, 1), 2)).toEqual([at(2026, 3, 23, 0), at(2026, 3, 30, 0)]);
});

test('weeklyMuscleSets: 1 para el principal, 0,5 por secundario, sin calentamiento ni series sin completar', () => {
  const { weekStarts, rows } = weeklyMuscleSets({
    now,
    workouts: [
      { id: 'esta', startedAt: at(2026, 12, 8) },
      { id: 'pasada', startedAt: at(2026, 12, 1) },
      { id: 'antigua', startedAt: at(2026, 10, 1) }, // fuera de las 8 semanas
    ],
    sets: [
      work('esta', 'press-banca'),
      work('esta', 'press-banca'),
      work('esta', 'press-banca', 'warmup'),
      work('esta', 'press-banca', 'normal', false),
      work('pasada', 'curl'),
      work('pasada', 'press-banca'),
      work('antigua', 'curl'),
      work('desconocido', 'curl'),
      work('esta', 'ejercicio-borrado'),
    ],
    exercises,
  });
  expect(weekStarts).toHaveLength(8);
  expect(weekStarts[7]).toBe(at(2026, 12, 7, 0));
  expect(rows.map((r) => [r.muscle, r.total])).toEqual([
    ['pecho', 3],
    ['hombros', 1.5],
    ['triceps', 1.5],
    ['biceps', 1],
  ]);
  expect(rows[0].perWeek).toEqual([0, 0, 0, 0, 0, 0, 1, 2]);
  expect(rows[1].perWeek).toEqual([0, 0, 0, 0, 0, 0, 0.5, 1]);
});

test('weeklyMuscleSets: domingo 23:30 cuenta en la semana anterior y lunes 00:30 en la actual', () => {
  const { rows } = weeklyMuscleSets({
    now,
    workouts: [
      { id: 'domingo', startedAt: new Date(2026, 11, 6, 23, 30).getTime() },
      { id: 'lunes', startedAt: new Date(2026, 11, 7, 0, 30).getTime() },
    ],
    sets: [work('domingo', 'curl'), work('lunes', 'curl'), work('lunes', 'curl')],
    exercises,
  });
  expect(rows).toEqual([{ muscle: 'biceps', perWeek: [0, 0, 0, 0, 0, 0, 1, 2], total: 3 }]);
});

test('weeklyMuscleSets sin datos', () => {
  expect(weeklyMuscleSets({ now, workouts: [], sets: [], exercises }).rows).toEqual([]);
});

test('heatLevel reparte en 4 niveles respecto al máximo', () => {
  expect(heatLevel(0, 10)).toBe(0);
  expect(heatLevel(0.5, 10)).toBe(1);
  expect(heatLevel(5, 10)).toBe(2);
  expect(heatLevel(7.5, 10)).toBe(3);
  expect(heatLevel(10, 10)).toBe(4);
  expect(heatLevel(3, 0)).toBe(0);
});
