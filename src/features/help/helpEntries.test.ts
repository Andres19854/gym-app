import { HELP_ENTRIES } from './helpEntries';

test('cada entrada tiene un id único que sirve de ancla y texto', () => {
  const ids = HELP_ENTRIES.map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const e of HELP_ENTRIES) {
    expect(e.id).toMatch(/^[a-z0-9-]+$/);
    expect(e.body.length + (e.steps?.length ?? 0)).toBeGreaterThan(0);
  }
});

test('están los términos y las guías que promete la fase', () => {
  const ids = HELP_ENTRIES.map((e) => e.id);
  for (const id of [
    'rpe', '1rm', 'serie-trabajo', 'superserie', 'dropset', 'al-fallo', 'volumen', 'rango-reps', 'descanso', 'progresion', 'racha', 'deload',
    'empezar-entreno', 'sugerencia-peso', 'copia-seguridad', 'instalar-iphone', 'instalar-android',
  ]) {
    expect(ids).toContain(id);
  }
  expect(HELP_ENTRIES.filter((e) => e.kind === 'howto').every((e) => e.steps || e.body.length > 1)).toBe(true);
});
