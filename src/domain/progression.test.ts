import type { Equipment, SetType } from '../db/types';
import { applySuggestion, suggestProgression } from './progression';

const base = {
  repMin: 8, repMax: 12, incrementKg: 2.5, equipment: 'barra' as Equipment, barKg: 20,
  platesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
};
const set = (weightKg: number, reps: number, type: SetType = 'normal', completed = true) => ({ weightKg, reps, type, completed });

test('sube el peso si todas las series de trabajo llegaron al máximo del rango', () => {
  expect(suggestProgression({ ...base, lastSets: [set(40, 12, 'warmup'), set(60, 12), set(60, 12)] }))
    .toEqual({ kind: 'increase', weightKg: 62.5, reps: 8 });
});

test('mantiene el peso y pide una rep más si alguna serie se quedó corta', () => {
  expect(suggestProgression({ ...base, lastSets: [set(60, 12), set(60, 12), set(60, 10)] }))
    .toEqual({ kind: 'keep', weightKg: 60, reps: 11 });
});

test('usa solo las series con el peso más alto', () => {
  expect(suggestProgression({ ...base, lastSets: [set(60, 12), set(65, 9)] }))
    .toEqual({ kind: 'keep', weightKg: 65, reps: 10 });
});

test('con barra redondea al siguiente peso montable', () => {
  expect(suggestProgression({ ...base, incrementKg: 1, lastSets: [set(60, 12)] }))
    .toEqual({ kind: 'increase', weightKg: 62.5, reps: 8 });
});

test('sin barra no redondea', () => {
  expect(suggestProgression({ ...base, equipment: 'mancuerna', incrementKg: 2, lastSets: [set(20, 12), set(20, 12)] }))
    .toEqual({ kind: 'increase', weightKg: 22, reps: 8 });
});

test('sin historial o sin series completadas no sugiere nada', () => {
  expect(suggestProgression({ ...base, lastSets: [] })).toBeNull();
  expect(suggestProgression({ ...base, lastSets: [set(60, 12, 'normal', false)] })).toBeNull();
});

test('applySuggestion solo cambia series pendientes que no son de calentamiento', () => {
  const sets = [
    { id: 'w', type: 'warmup' as SetType, completed: false },
    { id: 'a', type: 'normal' as SetType, completed: true },
    { id: 'b', type: 'normal' as SetType, completed: false },
    { id: 'c', type: 'failure' as SetType, completed: false },
  ];
  expect(applySuggestion(sets, { kind: 'increase', weightKg: 62.5, reps: 8 })).toEqual([
    { id: 'b', weightKg: 62.5, reps: 8 },
    { id: 'c', weightKg: 62.5, reps: 8 },
  ]);
});

test('con peso 0 (peso corporal) nunca sube el peso: sube repeticiones', () => {
  expect(suggestProgression({ ...base, lastSets: [set(0, 12), set(0, 12)] })).toEqual({ kind: 'keep', weightKg: 0, reps: 13 });
  expect(suggestProgression({ ...base, lastSets: [set(0, 9), set(0, 10)] })).toEqual({ kind: 'keep', weightKg: 0, reps: 10 });
});
