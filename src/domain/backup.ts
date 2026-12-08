import type { BodyLog, Exercise, ProgressPhoto, Routine, Settings, Workout, WorkoutSet } from '../db/types';
import { isoDate } from './format';

export const BACKUP_APP = 'gym-app';
export const BACKUP_VERSION = 1;
export const BACKUP_TABLES = ['exercises', 'routines', 'workouts', 'sets', 'bodyLogs', 'photos', 'settings'] as const;

export type BackupPhoto = Omit<ProgressPhoto, 'blob'> & { dataUrl: string };

export interface BackupData {
  exercises: Exercise[];
  routines: Routine[];
  workouts: Workout[];
  sets: WorkoutSet[];
  bodyLogs: BodyLog[];
  photos: BackupPhoto[];
  settings: Settings[];
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: number;
  includesPhotos: boolean;
  data: BackupData;
}

export type ValidationResult = { ok: true; backup: BackupFile } | { ok: false; error: string };

const PHOTO_DATA_URL = /^data:[^;,]+;base64,[A-Za-z0-9+/=]*$/;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function validateBackup(input: unknown): ValidationResult {
  if (!isObject(input) || input.app !== BACKUP_APP) return { ok: false, error: 'El archivo no es una copia de seguridad de esta app' };
  if (typeof input.version !== 'number' || input.version > BACKUP_VERSION) {
    return { ok: false, error: 'La copia es de una versión más nueva de la app' };
  }
  if (typeof input.exportedAt !== 'number' || typeof input.includesPhotos !== 'boolean' || !isObject(input.data)) {
    return { ok: false, error: 'El archivo está incompleto' };
  }
  const data = input.data;
  for (const table of BACKUP_TABLES) {
    const rows = data[table];
    if (!Array.isArray(rows) || !rows.every((r) => isObject(r) && typeof r.id === 'string')) {
      return { ok: false, error: `Datos no válidos en «${table}»` };
    }
  }
  const sets = data.sets as Record<string, unknown>[];
  if (!sets.every((s) => typeof s.workoutId === 'string' && typeof s.exerciseId === 'string' && typeof s.weightKg === 'number' && typeof s.reps === 'number')) {
    return { ok: false, error: 'Series no válidas' };
  }
  const photos = data.photos as Record<string, unknown>[];
  if (!photos.every((p) => typeof p.dataUrl === 'string')) return { ok: false, error: 'Fotos no válidas' };
  if (!photos.every((p) => PHOTO_DATA_URL.test(p.dataUrl as string))) return { ok: false, error: 'La copia tiene fotos dañadas.' };
  return { ok: true, backup: input as unknown as BackupFile };
}

export function summarizeBackup(b: BackupFile): string {
  const d = b.data;
  const custom = d.exercises.filter((e) => e.isCustom).length;
  return `${d.workouts.length} entrenos, ${d.routines.length} rutinas, ${custom} ejercicios propios, ${d.bodyLogs.length} registros corporales y ${d.photos.length} fotos`;
}

export function backupFileName(ts: number): string {
  return `gym-backup-${isoDate(ts)}.json`;
}
