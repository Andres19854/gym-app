import { longestWeekStreak, needsBackupReminder, nextRoutineId, startOfWeek, trainedDaysThisWeek, weekStreak } from './schedule';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const DAY = 86_400_000;

test('nextRoutineId recorre las rutinas en orden y vuelve al principio', () => {
  const routines = [{ id: 'b', order: 1 }, { id: 'a', order: 0 }, { id: 'c', order: 2 }];
  expect(nextRoutineId(routines, 'b')).toBe('c');
  expect(nextRoutineId(routines, 'c')).toBe('a');
  expect(nextRoutineId(routines, undefined)).toBe('a');
  expect(nextRoutineId(routines, 'borrada')).toBe('a');
  expect(nextRoutineId([], 'a')).toBeUndefined();
});

test('startOfWeek devuelve el lunes a las 00:00', () => {
  const monday = new Date(2026, 11, 7).getTime();
  expect(startOfWeek(at(2026, 12, 10, 15))).toBe(monday);
  expect(startOfWeek(at(2026, 12, 13, 23))).toBe(monday);
  expect(startOfWeek(at(2026, 12, 7, 0))).toBe(monday);
});

test('weekStreak cuenta semanas seguidas con algún entreno', () => {
  const now = at(2026, 12, 8);
  expect(weekStreak([at(2026, 12, 7), at(2026, 12, 1), at(2026, 11, 24), at(2026, 11, 10)], now)).toBe(3);
  // la semana actual aún sin entrenar no rompe la racha
  expect(weekStreak([at(2026, 12, 1), at(2026, 11, 24)], now)).toBe(2);
  expect(weekStreak([at(2026, 11, 17)], now)).toBe(0);
  expect(weekStreak([], now)).toBe(0);
});

test('trainedDaysThisWeek cuenta días distintos de esta semana', () => {
  const now = at(2026, 12, 8, 20);
  expect(trainedDaysThisWeek([at(2026, 12, 7, 9), at(2026, 12, 7, 19), at(2026, 12, 8), at(2026, 11, 30)], now)).toBe(2);
});

test('needsBackupReminder', () => {
  const now = at(2026, 12, 8);
  expect(needsBackupReminder(undefined, now, 0)).toBe(false);
  expect(needsBackupReminder(undefined, now, 2)).toBe(false);
  expect(needsBackupReminder(undefined, now, 3)).toBe(true);
  expect(needsBackupReminder(now - 10 * DAY, now, 20)).toBe(false);
  expect(needsBackupReminder(now - 31 * DAY, now, 20)).toBe(true);
});

test('longestWeekStreak encuentra la racha más larga aunque ya esté rota', () => {
  const starts = [
    at(2026, 9, 7), at(2026, 9, 9), // lunes 7 y miércoles 9 de septiembre: una sola semana
    at(2026, 9, 14), at(2026, 9, 21), at(2026, 9, 28), // 3 semanas más → 4 seguidas
    at(2026, 11, 16), at(2026, 11, 23), // hueco y luego 2 seguidas
  ];
  expect(longestWeekStreak(starts)).toBe(4);
  expect(longestWeekStreak([at(2026, 12, 8)])).toBe(1);
  expect(longestWeekStreak([])).toBe(0);
});

test('longestWeekStreak cruza los cambios de hora y el año nuevo', () => {
  // En Europa/Madrid la hora cambia el domingo 29 de marzo y el domingo 25 de octubre de 2026
  expect(longestWeekStreak([at(2026, 3, 26), at(2026, 4, 2)])).toBe(2);
  expect(longestWeekStreak([at(2026, 10, 20), at(2026, 10, 27)])).toBe(2);
  expect(longestWeekStreak([at(2026, 12, 29), at(2027, 1, 5)])).toBe(2);
});

test('domingo 23:30 y lunes 00:30 caen en semanas distintas', () => {
  const sunday = new Date(2026, 11, 6, 23, 30).getTime();
  const monday = new Date(2026, 11, 7, 0, 30).getTime();
  expect(longestWeekStreak([sunday, monday])).toBe(2);
  expect(weekStreak([sunday, monday], at(2026, 12, 9))).toBe(2);
  // lunes 00:30 y domingo 23:30 de la misma semana: una sola
  expect(longestWeekStreak([monday, new Date(2026, 11, 13, 23, 30).getTime()])).toBe(1);
});
