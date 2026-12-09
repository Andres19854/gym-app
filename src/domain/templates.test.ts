import { LOWER_BODY_BARBELL_IDS, ROUTINE_TEMPLATES, templateIncrementKg } from './templates';

test('hay tres plantillas con id único, nombre y descripción de una línea', () => {
  expect(ROUTINE_TEMPLATES.map((t) => t.name)).toEqual(['Full body 3 días', 'Torso / Pierna (4 días)', 'Push / Pull / Legs']);
  expect(new Set(ROUTINE_TEMPLATES.map((t) => t.id)).size).toBe(3);
  for (const t of ROUTINE_TEMPLATES) {
    expect(t.description.length).toBeGreaterThan(20);
    expect(t.description.length).toBeLessThanOrEqual(90);
    expect(t.description).not.toContain('\n');
  }
  expect(ROUTINE_TEMPLATES.map((t) => t.routines.length)).toEqual([2, 4, 3]);
});

test('ningún ejercicio se repite dentro de una rutina y cada rutina tiene de 5 a 6', () => {
  for (const r of ROUTINE_TEMPLATES.flatMap((t) => t.routines)) {
    const ids = r.exercises.map((e) => e.exerciseId);
    expect(new Set(ids).size, r.name).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(5);
    expect(ids.length).toBeLessThanOrEqual(6);
  }
});

test('valores sensatos: 3 o 4 series, rangos de 5 a 15 reps, descansos de 1 a 3 min e incremento según la regla', () => {
  for (const e of ROUTINE_TEMPLATES.flatMap((t) => t.routines.flatMap((r) => r.exercises))) {
    expect([3, 4]).toContain(e.sets);
    expect(e.repMin).toBeGreaterThanOrEqual(5);
    expect(e.repMax).toBeLessThanOrEqual(15);
    expect(e.repMax).toBeGreaterThan(e.repMin);
    expect(e.restSec).toBeGreaterThanOrEqual(60);
    expect(e.restSec).toBeLessThanOrEqual(180);
    expect(e.incrementKg).toBe(templateIncrementKg(e.exerciseId));
  }
});

test('una sola regla de incremento: 5 kg en pierna con barra, 2,5 kg en lo demás', () => {
  expect(templateIncrementKg('sentadilla')).toBe(5);
  expect(templateIncrementKg('peso-muerto-rumano')).toBe(5);
  expect(templateIncrementKg('prensa')).toBe(2.5);
  expect(templateIncrementKg('gemelos-pie')).toBe(2.5);
  expect(templateIncrementKg('press-banca')).toBe(2.5);
  expect(LOWER_BODY_BARBELL_IDS).toEqual(['sentadilla', 'peso-muerto', 'peso-muerto-rumano', 'hip-thrust']);
});

test('solo Full body se recomienda a quien empieza', () => {
  expect(ROUTINE_TEMPLATES.filter((t) => t.recommended).map((t) => t.id)).toEqual(['full-body-3']);
});
