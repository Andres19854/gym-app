import { db } from './db';
import { ensureSeed } from './seed';
import { DEFAULT_SETTINGS, getSettings, updateSettings } from './settings';
import { SEED_EXERCISES } from './exercises-seed';
import { resetDb } from '../test/db';

beforeEach(resetDb);

test('la biblioteca precargada tiene al menos 80 ejercicios con ids y nombres únicos', () => {
  expect(SEED_EXERCISES.length).toBeGreaterThanOrEqual(80);
  expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(SEED_EXERCISES.length);
  expect(new Set(SEED_EXERCISES.map((e) => e.name)).size).toBe(SEED_EXERCISES.length);
  expect(SEED_EXERCISES.every((e) => !e.isCustom && !e.archived)).toBe(true);
});

test('ensureSeed carga ejercicios y ajustes una sola vez', async () => {
  await ensureSeed();
  await ensureSeed();
  expect(await db.exercises.count()).toBe(SEED_EXERCISES.length);
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
});

test('getSettings devuelve los valores por defecto si no hay nada guardado', async () => {
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
});

test('updateSettings guarda cambios parciales', async () => {
  await ensureSeed();
  await updateSettings({ unit: 'lb', barKg: 15 });
  const s = await getSettings();
  expect(s.unit).toBe('lb');
  expect(s.barKg).toBe(15);
  expect(s.defaultRestSec).toBe(90);
});

test('getSettings completa los campos que falten sin compartir el objeto por defecto', async () => {
  await db.settings.put({ id: 'settings', unit: 'lb' } as never);
  const s = await getSettings();
  expect(s.unit).toBe('lb');
  expect(s.availablePlatesKg).toEqual(DEFAULT_SETTINGS.availablePlatesKg);
  expect(s.availablePlatesKg).not.toBe(DEFAULT_SETTINGS.availablePlatesKg);
  expect(await getSettings()).not.toBe(await getSettings());
});
