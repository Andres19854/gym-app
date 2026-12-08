import { formatWeight, fromDisplay, toDisplay } from './units';

test('kg se muestra tal cual (2 decimales)', () => {
  expect(toDisplay(100, 'kg')).toBe(100);
  expect(toDisplay(61.234, 'kg')).toBe(61.23);
});

test('lb convierte y redondea a 1 decimal', () => {
  expect(toDisplay(100, 'lb')).toBe(220.5);
  expect(fromDisplay(220.5, 'lb')).toBeCloseTo(100, 1);
  expect(fromDisplay(60, 'kg')).toBe(60);
});

test('formatWeight usa coma decimal y la unidad', () => {
  expect(formatWeight(62.5, 'kg')).toBe('62,5 kg');
  expect(formatWeight(100, 'lb')).toBe('220,5 lb');
});
