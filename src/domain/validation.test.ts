import { isValidReps, isValidRpe, isValidWeight, parseDecimal } from './validation';

test('parseDecimal acepta coma o punto y hasta 2 decimales', () => {
  expect(parseDecimal('62,5')).toBe(62.5);
  expect(parseDecimal(' 62.5 ')).toBe(62.5);
  expect(parseDecimal('10')).toBe(10);
  expect(parseDecimal('1,25')).toBe(1.25);
});

test('parseDecimal rechaza entradas no válidas', () => {
  for (const bad of ['', 'abc', '-5', '1.234', '1,2,3', '5kg']) expect(parseDecimal(bad)).toBeNull();
});

test('validaciones de peso, reps y RPE', () => {
  expect(isValidWeight(0)).toBe(true);
  expect(isValidWeight(-1)).toBe(false);
  expect(isValidWeight(1001)).toBe(false);
  expect(isValidReps(8)).toBe(true);
  expect(isValidReps(0)).toBe(true);
  expect(isValidReps(8.5)).toBe(false);
  expect(isValidReps(101)).toBe(false);
  expect(isValidRpe(8.5)).toBe(true);
  expect(isValidRpe(10)).toBe(true);
  expect(isValidRpe(8.3)).toBe(false);
  expect(isValidRpe(5)).toBe(false);
});
