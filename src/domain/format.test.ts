import { formatClock, formatDayMonth, formatDuration, formatLongDay, formatMonth, formatShortDate, formatTime, isoDate, normalizeText } from './format';

test('formatClock', () => {
  expect(formatClock(90)).toBe('1:30');
  expect(formatClock(5)).toBe('0:05');
  expect(formatClock(-3)).toBe('0:00');
});

test('formatDuration', () => {
  expect(formatDuration(3_723_000)).toBe('1:02:03');
  expect(formatDuration(45_000)).toBe('0:45');
});

test('isoDate usa la fecha local', () => {
  expect(isoDate(new Date(2026, 0, 5, 23, 30).getTime())).toBe('2026-01-05');
});

test('normalizeText quita tildes y pasa a minúsculas', () => {
  expect(normalizeText('Extensión de TRÍCEPS')).toBe('extension de triceps');
});

test('formatos de fecha cortos y largos', () => {
  const ts = new Date(2026, 11, 8, 18, 30).getTime();
  expect(formatTime(ts)).toBe('18:30');
  expect(formatShortDate(ts)).toBe('8 dic');
  expect(formatDayMonth(ts)).toBe('8/12');
  expect(formatMonth(ts)).toBe('diciembre de 2026');
  expect(formatLongDay(ts)).toBe('martes, 8 de diciembre');
});
