import { backupFileName, summarizeBackup, validateBackup } from './backup';

const valid = () => ({
  app: 'gym-app',
  version: 1,
  exportedAt: 1,
  includesPhotos: false,
  data: { exercises: [], routines: [], workouts: [], sets: [], bodyLogs: [], photos: [], settings: [] },
});

test('acepta una copia válida', () => {
  expect(validateBackup(valid()).ok).toBe(true);
});

test('rechaza lo que no es una copia de esta app', () => {
  const error = { ok: false, error: 'El archivo no es una copia de seguridad de esta app' };
  expect(validateBackup({ ...valid(), app: 'otra' })).toEqual(error);
  expect(validateBackup(null)).toEqual(error);
  expect(validateBackup([])).toEqual(error);
});

test('rechaza versiones más nuevas', () => {
  expect(validateBackup({ ...valid(), version: 2 })).toEqual({ ok: false, error: 'La copia es de una versión más nueva de la app' });
});

test('rechaza tablas que faltan o filas sin id', () => {
  const b = valid();
  const data: Record<string, unknown> = { ...b.data };
  delete data.routines;
  expect(validateBackup({ ...b, data })).toEqual({ ok: false, error: 'Datos no válidos en «routines»' });
  expect(validateBackup({ ...b, data: { ...b.data, sets: [{}] } })).toEqual({ ok: false, error: 'Datos no válidos en «sets»' });
});

test('rechaza series mal formadas', () => {
  const b = valid();
  const sets = [{ id: 's', workoutId: 'w', exerciseId: 'e', weightKg: '60', reps: 8 }];
  expect(validateBackup({ ...b, data: { ...b.data, sets } })).toEqual({ ok: false, error: 'Series no válidas' });
});

test('summarizeBackup y backupFileName', () => {
  const b = valid();
  const result = validateBackup({
    ...b,
    data: {
      ...b.data,
      workouts: [
        { id: 'a', exercises: [], startedAt: 1, status: 'finished' },
        { id: 'b', exercises: [], startedAt: 2, status: 'finished' },
      ],
      routines: [{ id: 'r', exercises: [] }],
      exercises: [
        { id: 'x', isCustom: true, secondaryMuscles: [] },
        { id: 'y', isCustom: false, secondaryMuscles: [] },
      ],
    },
  });
  if (!result.ok) throw new Error(result.error);
  expect(summarizeBackup(result.backup)).toBe('2 entrenos, 1 rutinas, 1 ejercicios propios, 0 registros corporales y 0 fotos');
  expect(backupFileName(new Date(2026, 11, 8, 10).getTime())).toBe('gym-backup-2026-12-08.json');
});

test('rechaza fotos con data URL dañada', () => {
  const b = valid();
  const bad = [{ id: 'p', date: 1, pose: 'frente', dataUrl: 'data:image/png;base64,@@no-base64@@' }];
  expect(validateBackup({ ...b, data: { ...b.data, photos: bad } })).toEqual({ ok: false, error: 'La copia tiene fotos dañadas.' });
  const good = [{ id: 'p', date: 1, pose: 'frente', dataUrl: 'data:image/png;base64,aG9sYQ==' }];
  expect(validateBackup({ ...b, data: { ...b.data, photos: good } }).ok).toBe(true);
});

test('rechaza campos que las pantallas necesitan', () => {
  const b = valid();
  const withData = (patch: Record<string, unknown>) => validateBackup({ ...b, data: { ...b.data, ...patch } });
  const set = { id: 's', workoutId: 'w', exerciseId: 'e', weightKg: 1, reps: 1, type: 'normal', completed: true };
  const workout = { id: 'w', exercises: [], startedAt: 1, status: 'finished' };
  expect(withData({ sets: [set], workouts: [workout] }).ok).toBe(true);
  expect(withData({ sets: [{ ...set, type: 'rara' }] })).toEqual({ ok: false, error: 'Series no válidas' });
  expect(withData({ sets: [{ ...set, completed: 'sí' }] })).toEqual({ ok: false, error: 'Series no válidas' });
  expect(withData({ exercises: [{ id: 'x' }] })).toEqual({ ok: false, error: 'Ejercicios no válidos' });
  expect(withData({ routines: [{ id: 'r' }] })).toEqual({ ok: false, error: 'Rutinas no válidas' });
  expect(withData({ routines: [{ id: 'r', exercises: [{ sets: 3 }] }] })).toEqual({ ok: false, error: 'Rutinas no válidas' });
  expect(withData({ workouts: [{ ...workout, exercises: undefined }] })).toEqual({ ok: false, error: 'Entrenos no válidos' });
  expect(withData({ workouts: [{ ...workout, status: 'raro' }] })).toEqual({ ok: false, error: 'Entrenos no válidos' });
  expect(withData({ workouts: [{ ...workout, startedAt: '1' }] })).toEqual({ ok: false, error: 'Entrenos no válidos' });
});

test('rechaza más de un entreno en curso', () => {
  const b = valid();
  const w = (id: string) => ({ id, exercises: [], startedAt: 1, status: 'in_progress' });
  expect(validateBackup({ ...b, data: { ...b.data, workouts: [w('a')] } }).ok).toBe(true);
  expect(validateBackup({ ...b, data: { ...b.data, workouts: [w('a'), w('b')] } })).toEqual({
    ok: false,
    error: 'La copia tiene más de un entreno en curso',
  });
});

test('rechaza registros corporales y fotos que la pestaña Cuerpo no podría mostrar', () => {
  const b = valid();
  const withData = (patch: Record<string, unknown>) => validateBackup({ ...b, data: { ...b.data, ...patch } });
  const log = { id: 'l', date: 1, weightKg: 80, bodyFatPct: 18, measurements: { cintura: 82 } };
  const photo = { id: 'p', date: 1, pose: 'frente', dataUrl: 'data:image/jpeg;base64,aG9sYQ==' };
  expect(withData({ bodyLogs: [log, { id: 'm', date: 2 }], photos: [photo] }).ok).toBe(true);
  const badLogs = 'Registros corporales no válidos';
  expect(withData({ bodyLogs: [{ ...log, date: '1' }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, weightKg: '80' }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, bodyFatPct: null }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, measurements: { cintura: '82' } }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, measurements: [82] }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ photos: [{ ...photo, pose: 'perfil' }] })).toEqual({ ok: false, error: 'Fotos no válidas' });
  expect(withData({ photos: [{ ...photo, date: undefined }] })).toEqual({ ok: false, error: 'Fotos no válidas' });
});
