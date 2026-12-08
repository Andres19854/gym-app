import type { SetType } from '../db/types';
import { computeRecords, estimate1RM, findNewRecords, totalVolume } from './stats';

const s = (workoutId: string, weightKg: number, reps: number, type: SetType = 'normal', completed = true) => ({
  workoutId, weightKg, reps, type, completed,
});

test('estimate1RM con la fórmula de Epley', () => {
  expect(estimate1RM(100, 1)).toBe(100);
  expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 2);
  expect(estimate1RM(100, 0)).toBeNull();
  expect(estimate1RM(100, 13)).toBeNull();
  expect(estimate1RM(0, 5)).toBeNull();
});

test('totalVolume ignora calentamientos y series sin completar', () => {
  expect(totalVolume([s('a', 100, 5), s('a', 40, 10, 'warmup'), s('a', 100, 5, 'normal', false)])).toBe(500);
});

test('computeRecords', () => {
  const r = computeRecords([s('a', 100, 5), s('a', 80, 10), s('b', 105, 3)]);
  expect(r.best1RM).toBeCloseTo(116.67, 2);
  expect(r.bestWeightForReps).toEqual({ 1: 105, 3: 105, 5: 100, 8: 80, 10: 80, 12: null });
  expect(r.bestSessionVolume).toBe(1300);
});

test('computeRecords sin series devuelve nulos', () => {
  const r = computeRecords([]);
  expect(r.best1RM).toBeNull();
  expect(r.bestSessionVolume).toBeNull();
});

test('findNewRecords detecta 1RM, el récord de reps más alto y volumen', () => {
  const hits = findNewRecords([s('a', 60, 8)], [s('b', 70, 8)]);
  expect(hits).toEqual([
    { kind: '1rm', valueKg: expect.closeTo(88.67, 2) },
    { kind: 'reps', reps: 8, valueKg: 70 },
    { kind: 'volume', valueKg: 560 },
  ]);
});

test('findNewRecords sin historial previo o sin mejora no devuelve nada', () => {
  expect(findNewRecords([], [s('b', 70, 8)])).toEqual([]);
  expect(findNewRecords([s('a', 80, 8)], [s('b', 70, 8)])).toEqual([]);
});
