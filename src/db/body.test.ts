import Dexie from 'dexie';
import { addPhoto, deletePhoto, deleteWeight, getBodyLogs, getPhotos, isQuotaError, logWeight, QUOTA_MESSAGE, saveMeasurements } from './body';
import { db } from './db';
import { resetAndSeed } from '../test/db';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9); // miércoles 9 de diciembre de 2026, 09:00

beforeEach(resetAndSeed);

test('logWeight guarda un registro por día, a mediodía, y actualiza si ya existe', async () => {
  await logWeight('2026-12-08', 80.4, NOW);
  await logWeight('2026-12-09', 80, NOW);
  await logWeight('2026-12-08', 80.2, NOW);
  const logs = await getBodyLogs();
  expect(logs.map((l) => [l.date, l.weightKg])).toEqual([
    [at(2026, 12, 8), 80.2],
    [at(2026, 12, 9), 80],
  ]);
});

test('logWeight conserva las medidas del día', async () => {
  await saveMeasurements('2026-12-08', { measurements: { cintura: 82 } }, NOW);
  await logWeight('2026-12-08', 80, NOW);
  const [log] = await getBodyLogs();
  expect(log).toMatchObject({ weightKg: 80, measurements: { cintura: 82 } });
});

test('logWeight valida el peso y la fecha', async () => {
  await expect(logWeight('2026-12-09', 10, NOW)).rejects.toThrow('Peso no válido');
  await expect(logWeight('2026-12-10', 80, NOW)).rejects.toThrow('La fecha no puede ser futura');
  await expect(logWeight('2026-02-30', 80, NOW)).rejects.toThrow('Elige una fecha válida');
  expect(await db.bodyLogs.count()).toBe(0);
});

test('saveMeasurements sustituye las medidas del día y conserva el peso', async () => {
  await logWeight('2026-12-08', 80, NOW);
  await saveMeasurements('2026-12-08', { bodyFatPct: 18, measurements: { cintura: 82, brazo: 35 } }, NOW);
  await saveMeasurements('2026-12-08', { measurements: { cintura: 81.5 } }, NOW);
  const [log] = await getBodyLogs();
  expect(log).toEqual({ id: log.id, date: at(2026, 12, 8), weightKg: 80, measurements: { cintura: 81.5 } });
});

test('saveMeasurements vacío borra el registro si no tiene peso', async () => {
  await saveMeasurements('2026-12-08', { bodyFatPct: 18, measurements: {} }, NOW);
  expect(await db.bodyLogs.count()).toBe(1);
  await saveMeasurements('2026-12-08', { measurements: {} }, NOW);
  expect(await db.bodyLogs.count()).toBe(0);
  await saveMeasurements('2026-12-07', { measurements: {} }, NOW); // sin registro: no crea nada
  expect(await db.bodyLogs.count()).toBe(0);
});

test('saveMeasurements valida los valores', async () => {
  await expect(saveMeasurements('2026-12-08', { bodyFatPct: 90, measurements: {} }, NOW)).rejects.toThrow('% de grasa no válido');
  await expect(saveMeasurements('2026-12-08', { measurements: { cintura: 2 } }, NOW)).rejects.toThrow('Medida no válida');
  await expect(saveMeasurements('2026-12-10', { measurements: { cintura: 80 } }, NOW)).rejects.toThrow('La fecha no puede ser futura');
});

test('deleteWeight quita el peso y borra el registro si queda vacío', async () => {
  await logWeight('2026-12-08', 80, NOW);
  await saveMeasurements('2026-12-08', { measurements: { cintura: 82 } }, NOW);
  await logWeight('2026-12-09', 79.8, NOW);
  const [withMeasures, onlyWeight] = await getBodyLogs();
  await deleteWeight(withMeasures.id);
  await deleteWeight(onlyWeight.id);
  await deleteWeight('no-existe');
  expect(await getBodyLogs()).toEqual([{ id: withMeasures.id, date: at(2026, 12, 8), measurements: { cintura: 82 } }]);
});

test('addPhoto guarda la foto con la fecha del día y getPhotos las da de la más reciente a la más antigua', async () => {
  // En jsdom, fake-indexeddb no conserva el contenido de un Blob: aquí se comprueban los metadatos
  const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
  const older = await addPhoto({ day: '2026-11-08', pose: 'frente', blob }, NOW);
  const newer = await addPhoto({ day: '2026-12-09', pose: 'lado', blob }, NOW);
  const photos = await getPhotos();
  expect(photos.map((p) => [p.id, p.date, p.pose])).toEqual([
    [newer, at(2026, 12, 9), 'lado'],
    [older, at(2026, 11, 8), 'frente'],
  ]);
  await deletePhoto(older);
  expect((await getPhotos()).map((p) => p.id)).toEqual([newer]);
});

test('addPhoto valida la postura y la fecha', async () => {
  const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
  await expect(addPhoto({ day: '2026-12-10', pose: 'frente', blob }, NOW)).rejects.toThrow('La fecha no puede ser futura');
  await expect(addPhoto({ day: '2026-12-09', pose: 'perfil' as 'frente', blob }, NOW)).rejects.toThrow('Postura no válida');
});

test('sin espacio, addPhoto lanza un mensaje claro', async () => {
  vi.spyOn(db.photos, 'add').mockRejectedValue(new Dexie.QuotaExceededError('quota'));
  await expect(addPhoto({ day: '2026-12-09', pose: 'frente', blob: new Blob(['x']) }, NOW)).rejects.toThrow(QUOTA_MESSAGE);
});

test('isQuotaError reconoce el error directo y el envuelto por Dexie', () => {
  expect(isQuotaError(new DOMException('lleno', 'QuotaExceededError'))).toBe(true);
  expect(isQuotaError(new Dexie.AbortError('abortada', new DOMException('lleno', 'QuotaExceededError')))).toBe(true);
  expect(isQuotaError(new Error('otro'))).toBe(false);
  expect(isQuotaError(undefined)).toBe(false);
});
