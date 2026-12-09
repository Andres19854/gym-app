import { addMonths, formatMonthParam, monthGrid, monthOf, parseMonthParam, sameMonth, workoutsByDay } from './calendar';

const day = (ts: number | null) => (ts === null ? null : new Date(ts).getDate());

test('monthGrid de diciembre de 2026 empieza en martes y tiene 5 semanas', () => {
  const grid = monthGrid({ year: 2026, month: 11 });
  expect(grid).toHaveLength(5);
  expect(grid[0].map(day)).toEqual([null, 1, 2, 3, 4, 5, 6]);
  expect(grid[4].map(day)).toEqual([28, 29, 30, 31, null, null, null]);
  expect(grid.every((w) => w.length === 7)).toBe(true);
  expect(grid[0][1]).toBe(new Date(2026, 11, 1).getTime());
});

test('monthGrid de un mes que empieza en lunes no deja hueco delante', () => {
  // febrero de 2027 empieza en lunes y tiene 28 días → 4 semanas exactas
  const grid = monthGrid({ year: 2027, month: 1 });
  expect(grid).toHaveLength(4);
  expect(grid[0].map(day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test('addMonths, monthOf y sameMonth cruzan el año', () => {
  expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
  expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  expect(monthOf(new Date(2026, 11, 31, 23).getTime())).toEqual({ year: 2026, month: 11 });
  expect(sameMonth({ year: 2026, month: 3 }, { year: 2026, month: 3 })).toBe(true);
  expect(sameMonth({ year: 2026, month: 3 }, { year: 2027, month: 3 })).toBe(false);
});

test('monthGrid en el mes del cambio de hora da la medianoche local de cada día', () => {
  // marzo de 2026: en Europa/Madrid el domingo 29 dura 23 horas
  const days = monthGrid({ year: 2026, month: 2 }).flat().filter((ts): ts is number => ts !== null);
  expect(days.map((ts) => new Date(ts).getDate())).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  expect(days.every((ts) => new Date(ts).getHours() === 0)).toBe(true);
});

test('workoutsByDay agrupa por día local en orden de inicio', () => {
  const map = workoutsByDay([
    { id: 'tarde', startedAt: new Date(2026, 11, 8, 19).getTime() },
    { id: 'manana', startedAt: new Date(2026, 11, 8, 8).getTime() },
    { id: 'domingo-noche', startedAt: new Date(2026, 11, 6, 23, 30).getTime() },
    { id: 'lunes-madrugada', startedAt: new Date(2026, 11, 7, 0, 30).getTime() },
  ]);
  expect(map.get('2026-12-08')?.map((w) => w.id)).toEqual(['manana', 'tarde']);
  expect(map.get('2026-12-06')?.map((w) => w.id)).toEqual(['domingo-noche']);
  expect(map.get('2026-12-07')?.map((w) => w.id)).toEqual(['lunes-madrugada']);
  expect(map.has('2026-12-09')).toBe(false);
});

test('parseMonthParam valida AAAA-MM y cae en el mes actual si no vale o es posterior', () => {
  const now = new Date(2026, 11, 9, 12).getTime();
  const current = { year: 2026, month: 11 };
  expect(parseMonthParam('2026-10', now)).toEqual({ year: 2026, month: 9 });
  expect(parseMonthParam('2026-12', now)).toEqual(current);
  expect(parseMonthParam('2027-01', now)).toEqual(current);
  expect(parseMonthParam('2026-13', now)).toEqual(current);
  expect(parseMonthParam('2026-00', now)).toEqual(current);
  expect(parseMonthParam('2026-1', now)).toEqual(current);
  expect(parseMonthParam('abc', now)).toEqual(current);
  expect(parseMonthParam('', now)).toEqual(current);
  expect(parseMonthParam(null, now)).toEqual(current);
});

test('formatMonthParam escribe AAAA-MM con el mes de 1 a 12', () => {
  expect(formatMonthParam({ year: 2026, month: 9 })).toBe('2026-10');
  expect(formatMonthParam({ year: 2026, month: 0 })).toBe('2026-01');
});
