import { exportBackup, importBackup } from './backup';
import { db } from './db';
import { completeWelcome, dismissTip, resetTips, shouldShowWelcome } from './onboarding';
import { getSettings, updateSettings } from './settings';
import { startWorkout } from './workouts';
import { validateBackup } from '../domain/backup';
import { resetAndSeed, resetDb } from '../test/db';
import { createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

test('la bienvenida sale solo si la app no se ha usado nunca', async () => {
  expect(await shouldShowWelcome()).toBe(true);
  await completeWelcome();
  expect(await shouldShowWelcome()).toBe(false);
});

test('una rutina o un entreno (aunque esté en curso) cuentan como uso', async () => {
  await createRoutineWith('Pierna', []);
  expect(await shouldShowWelcome()).toBe(false);
  await db.routines.clear();
  await startWorkout();
  expect(await shouldShowWelcome()).toBe(false);
});

test('también cuentan como uso un registro corporal, una foto o un ejercicio propio', async () => {
  await db.bodyLogs.add({ id: 'b1', date: new Date(2026, 11, 1).getTime(), weightKg: 80 });
  expect(await shouldShowWelcome()).toBe(false);
  await db.bodyLogs.clear();
  await db.photos.add({ id: 'f1', date: new Date(2026, 11, 1).getTime(), pose: 'frente', blob: new Blob(['x'], { type: 'image/jpeg' }) });
  expect(await shouldShowWelcome()).toBe(false);
  await db.photos.clear();
  await db.exercises.add({ id: 'mio', name: 'Mi ejercicio', primaryMuscle: 'pecho', secondaryMuscles: [], equipment: 'otro', isCustom: true, archived: false });
  expect(await shouldShowWelcome()).toBe(false);
  await db.exercises.delete('mio');
  expect(await shouldShowWelcome()).toBe(true);
});

test('cerrar un consejo se guarda una sola vez y se puede restablecer', async () => {
  expect((await getSettings()).tipsDismissed).toBeUndefined();
  await dismissTip('workout');
  await dismissTip('workout');
  await dismissTip('summary');
  expect((await getSettings()).tipsDismissed).toEqual(['workout', 'summary']);
  await resetTips();
  expect((await getSettings()).tipsDismissed).toEqual([]);
  expect((await getSettings()).unit).toBe('kg'); // el resto de ajustes no se toca
});

test('los cambios de ajustes a la vez no se pisan', async () => {
  await Promise.all([updateSettings({ unit: 'lb' }), completeWelcome(), dismissTip('workout'), dismissTip('summary')]);
  expect(await getSettings()).toMatchObject({ unit: 'lb', onboardingDone: true });
  expect([...((await getSettings()).tipsDismissed ?? [])].sort()).toEqual(['summary', 'workout']);
});

test('sin registro de ajustes, guardar uno crea el resto con los valores por defecto', async () => {
  await resetDb();
  await completeWelcome();
  expect(await db.settings.get('settings')).toMatchObject({ unit: 'kg', defaultRestSec: 90, barKg: 20, onboardingDone: true });
});

test('la copia de seguridad conserva la bienvenida y los consejos cerrados', async () => {
  await completeWelcome();
  await dismissTip('summary');
  const exported = JSON.parse(JSON.stringify(await exportBackup(false)));
  const result = validateBackup(exported);
  if (!result.ok) throw new Error(result.error);
  await resetAndSeed();
  expect(await shouldShowWelcome()).toBe(true);
  await importBackup(result.backup);
  expect(await getSettings()).toMatchObject({ onboardingDone: true, tipsDismissed: ['summary'] });
});

test('una copia anterior a esta fase (sin estos campos) se acepta; con datos, la bienvenida no vuelve', async () => {
  await createRoutineWith('Pierna', []);
  const exported = JSON.parse(JSON.stringify(await exportBackup(false)));
  delete exported.data.settings[0].onboardingDone;
  delete exported.data.settings[0].tipsDismissed;
  const result = validateBackup(exported);
  if (!result.ok) throw new Error(result.error);
  await completeWelcome();
  await dismissTip('workout');
  await importBackup(result.backup);
  const settings = await getSettings();
  expect(settings.onboardingDone).toBeUndefined(); // la copia reemplaza los ajustes
  expect(settings.tipsDismissed).toBeUndefined(); // así que los consejos vuelven a salir una vez
  expect(await shouldShowWelcome()).toBe(false); // pero la bienvenida no: hay una rutina
});
