import { groupByMonth, shiftWorkoutTimes, startForDay, withDay } from './history';

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

test('withDay cambia el día y conserva la hora local', () => {
  expect(withDay(at(2026, 12, 8, 18, 30), '2026-11-20')).toBe(at(2026, 11, 20, 18, 30));
  // cruzando los cambios de hora de Europa/Madrid (29 mar y 25 oct de 2026) la hora local se mantiene
  expect(withDay(at(2026, 10, 20, 9), '2026-10-27')).toBe(at(2026, 10, 27, 9));
  expect(withDay(at(2026, 3, 26, 9), '2026-04-02')).toBe(at(2026, 4, 2, 9));
});

test('withDay rechaza días mal formados o inexistentes', () => {
  expect(withDay(at(2026, 12, 8), '')).toBeNull();
  expect(withDay(at(2026, 12, 8), '2026-02-30')).toBeNull();
  expect(withDay(at(2026, 12, 8), '8/12/2026')).toBeNull();
});

test('startForDay conserva la hora en días pasados y nunca deja el inicio en el futuro', () => {
  const startedAt = at(2026, 11, 10, 18, 30);
  const now = at(2026, 11, 12, 9, 15);
  expect(startForDay(startedAt, '2026-11-03', now)).toEqual({ startedAt: at(2026, 11, 3, 18, 30) });
  // hoy, pero las 18:30 aún no han llegado → ahora mismo
  expect(startForDay(startedAt, '2026-11-12', now)).toEqual({ startedAt: now });
  // hoy y la hora ya pasó → se conserva
  expect(startForDay(at(2026, 11, 10, 7), '2026-11-12', now)).toEqual({ startedAt: at(2026, 11, 12, 7) });
  expect(startForDay(startedAt, '2026-11-13', now)).toEqual({ error: 'La fecha no puede ser futura' });
  expect(startForDay(startedAt, '', now)).toEqual({ error: 'Elige una fecha válida' });
});

test('startForDay con duración: el entreno entero termina como mucho ahora', () => {
  const startedAt = at(2026, 11, 10, 18);
  const now = at(2026, 11, 12, 10);
  const hour = 3_600_000;
  // hoy, 18:00 + 1 h acabaría en el futuro → empieza una hora antes de ahora
  expect(startForDay(startedAt, '2026-11-12', now, hour)).toEqual({ startedAt: now - hour });
  // hoy y ya cabe entero → se conserva la hora
  expect(startForDay(at(2026, 11, 10, 7), '2026-11-12', now, hour)).toEqual({ startedAt: at(2026, 11, 12, 7) });
  // un día pasado no se toca aunque la duración sea larga
  expect(startForDay(startedAt, '2026-11-03', now, hour)).toEqual({ startedAt: at(2026, 11, 3, 18) });
  // sin sitio hoy (00:30 y 1 h de duración) no baja de la medianoche del día elegido
  const early = at(2026, 11, 12, 0, 30);
  expect(startForDay(startedAt, '2026-11-12', early, hour)).toEqual({ startedAt: at(2026, 11, 12, 0) });
  expect(startForDay(startedAt, '2026-11-13', now, hour)).toEqual({ error: 'La fecha no puede ser futura' });
});

test('shiftWorkoutTimes mueve inicio, fin y series la misma cantidad', () => {
  const workout = { startedAt: 1_000_000, endedAt: 1_000_000 + 3_600_000 };
  const sets = [
    { id: 'a', completedAt: 1_000_000 + 60_000 },
    { id: 'b', completedAt: undefined },
    { id: 'c', completedAt: 1_000_000 + 120_000 },
  ];
  expect(shiftWorkoutTimes(workout, sets, 5_000_000)).toEqual({
    startedAt: 5_000_000,
    endedAt: 5_000_000 + 3_600_000,
    sets: [
      { id: 'a', completedAt: 5_000_000 + 60_000 },
      { id: 'c', completedAt: 5_000_000 + 120_000 },
    ],
  });
  expect(shiftWorkoutTimes({ startedAt: 10 }, [], 4).endedAt).toBeUndefined();
});

test('groupByMonth agrupa del más reciente al más antiguo', () => {
  const groups = groupByMonth([
    { id: 'nov', startedAt: at(2026, 11, 30) },
    { id: 'dic-1', startedAt: at(2026, 12, 1) },
    { id: 'dic-8', startedAt: at(2026, 12, 8) },
    { id: 'dic-2025', startedAt: at(2025, 12, 15) },
  ]);
  expect(groups.map((g) => g.title)).toEqual(['diciembre de 2026', 'noviembre de 2026', 'diciembre de 2025']);
  expect(groups[0].items.map((w) => w.id)).toEqual(['dic-8', 'dic-1']);
  expect(groupByMonth([])).toEqual([]);
});
