import { db } from './db';
import { newId } from './id';
import type { BodyLog, ProgressPhoto } from './types';
import { cleanLog, dayBounds, isValidBodyFat, isValidBodyWeight, isValidMeasurement, type DayBounds, type MeasurementValues } from '../domain/body';
import { isoDate } from '../domain/format';
import { POSES, type Pose } from '../domain/photos';

/** Día válido y no futuro (`AAAA-MM-DD`, hora local). */
function requireDay(day: string, now: number): DayBounds {
  const bounds = dayBounds(day);
  if (!bounds) throw new Error('Elige una fecha válida');
  if (day > isoDate(now)) throw new Error('La fecha no puede ser futura');
  return bounds;
}

function logOfDay({ start, end }: DayBounds): Promise<BodyLog | undefined> {
  return db.bodyLogs.where('date').between(start, end, true, false).first();
}

/** Todos los registros corporales, del más antiguo al más reciente. */
export async function getBodyLogs(): Promise<BodyLog[]> {
  return db.bodyLogs.orderBy('date').toArray();
}

/** Guarda el peso del día (un registro por día: si ya existe, se actualiza). */
export async function logWeight(day: string, weightKg: number, now: number = Date.now()): Promise<void> {
  if (!isValidBodyWeight(weightKg)) throw new Error('Peso no válido');
  const bounds = requireDay(day, now);
  await db.transaction('rw', db.bodyLogs, async () => {
    const existing = await logOfDay(bounds);
    if (existing) await db.bodyLogs.update(existing.id, { weightKg });
    else await db.bodyLogs.add({ id: newId(), date: bounds.noon, weightKg });
  });
}

/** Sustituye el % de grasa y las medidas del día; lo que no venga se borra. El peso del día no se toca. */
export async function saveMeasurements(day: string, values: MeasurementValues, now: number = Date.now()): Promise<void> {
  if (values.bodyFatPct !== undefined && !isValidBodyFat(values.bodyFatPct)) throw new Error('% de grasa no válido');
  if (Object.values(values.measurements).some((cm) => cm !== undefined && !isValidMeasurement(cm))) throw new Error('Medida no válida');
  const bounds = requireDay(day, now);
  await db.transaction('rw', db.bodyLogs, async () => {
    const existing = await logOfDay(bounds);
    const next = cleanLog({
      id: existing?.id ?? newId(),
      date: existing?.date ?? bounds.noon,
      weightKg: existing?.weightKg,
      bodyFatPct: values.bodyFatPct,
      measurements: values.measurements,
    });
    if (next) await db.bodyLogs.put(next);
    else if (existing) await db.bodyLogs.delete(existing.id);
  });
}

/** Quita el peso de un registro; si no le queda nada más, borra el registro. */
export async function deleteWeight(id: string): Promise<void> {
  await db.transaction('rw', db.bodyLogs, async () => {
    const log = await db.bodyLogs.get(id);
    if (!log) return;
    const next = cleanLog({ ...log, weightKg: undefined });
    if (next) await db.bodyLogs.put(next);
    else await db.bodyLogs.delete(id);
  });
}

export const QUOTA_MESSAGE =
  'No queda espacio en el móvil para guardar la foto. Borra fotos antiguas o libera espacio en el teléfono y vuelve a intentarlo.';

/** `QuotaExceededError` del navegador, también cuando Dexie lo envuelve (`inner`) al abortar la transacción. */
export function isQuotaError(e: unknown): boolean {
  let current: unknown = e;
  for (let depth = 0; current && depth < 4; depth++) {
    if ((current as { name?: unknown }).name === 'QuotaExceededError') return true;
    current = (current as { inner?: unknown }).inner;
  }
  return false;
}

/** Fotos, de la más reciente a la más antigua. */
export async function getPhotos(): Promise<ProgressPhoto[]> {
  return db.photos.orderBy('date').reverse().toArray();
}

/** Guarda una foto ya comprimida con la fecha del día (mediodía local). Sin espacio, lanza un error con `QUOTA_MESSAGE`. */
export async function addPhoto(photo: { day: string; pose: Pose; blob: Blob }, now: number = Date.now()): Promise<string> {
  if (!POSES.some((p) => p.id === photo.pose)) throw new Error('Postura no válida');
  const { noon } = requireDay(photo.day, now);
  const id = newId();
  try {
    await db.photos.add({ id, date: noon, pose: photo.pose, blob: photo.blob });
  } catch (e) {
    if (isQuotaError(e)) throw new Error(QUOTA_MESSAGE);
    throw e;
  }
  return id;
}

export async function deletePhoto(id: string): Promise<void> {
  await db.photos.delete(id);
}
