import { calculatePlates } from './plates';

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

test('peso exacto', () => {
  expect(calculatePlates(100, 20, PLATES)).toEqual({ perSide: [25, 15], achievedKg: 100, remainderKg: 0 });
  expect(calculatePlates(62.5, 20, PLATES)).toEqual({ perSide: [20, 1.25], achievedKg: 62.5, remainderKg: 0 });
  expect(calculatePlates(140, 20, PLATES)).toEqual({ perSide: [25, 25, 10], achievedKg: 140, remainderKg: 0 });
});

test('peso no montable devuelve el más cercano por debajo', () => {
  expect(calculatePlates(61, 20, PLATES)).toEqual({ perSide: [20], achievedKg: 60, remainderKg: 1 });
});

test('peso menor que la barra', () => {
  expect(calculatePlates(15, 20, PLATES)).toEqual({ perSide: [], achievedKg: 20, remainderKg: -5 });
});

test('discos desordenados', () => {
  expect(calculatePlates(60, 20, [5, 20, 10]).perSide).toEqual([20]);
});

test('un peso no finito no cuelga el cálculo', () => {
  expect(calculatePlates(Infinity, 20, PLATES)).toEqual({ perSide: [], achievedKg: 20, remainderKg: 0 });
  expect(calculatePlates(NaN, 20, PLATES)).toEqual({ perSide: [], achievedKg: 20, remainderKg: 0 });
});
