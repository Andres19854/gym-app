import { needsBackupReminder, nextRoutineId, startOfWeek, trainedDaysThisWeek, weekStreak } from './schedule';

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
