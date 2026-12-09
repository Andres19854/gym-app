import type { ProgressPhoto } from '../db/types';
import { isoDate } from './format';

export type Pose = ProgressPhoto['pose'];
export const POSES: { id: Pose; label: string }[] = [
  { id: 'frente', label: 'Frente' },
  { id: 'lado', label: 'Lado' },
  { id: 'espalda', label: 'Espalda' },
];
export const poseLabel = (pose: Pose): string => POSES.find((p) => p.id === pose)?.label ?? pose;

/** Lado largo máximo de una foto guardada, en píxeles. */
export const PHOTO_MAX_SIDE = 1280;
/** Calidad JPEG (0–1): buen detalle con unos 150–300 kB por foto. */
export const PHOTO_QUALITY = 0.82;

/** Tamaño para que el lado largo no pase de `maxSide`, sin agrandar nunca; `null` si las medidas no son válidas. */
export function fitWithin(width: number, height: number, maxSide = PHOTO_MAX_SIDE): { width: number; height: number } | null {
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) return null;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

type PhotoRef = Pick<ProgressPhoto, 'id' | 'date' | 'pose'>;

const poseOrder = (p: Pose) => POSES.findIndex((x) => x.id === p);
/** Del más reciente al más antiguo; el mismo día, en el orden frente, lado, espalda. */
const newestFirst = (a: PhotoRef, b: PhotoRef) => b.date - a.date || poseOrder(a.pose) - poseOrder(b.pose);

export interface PhotoDay<T> {
  day: string;
  date: number;
  photos: T[];
}

/** Fotos agrupadas por día (hora local), del día más reciente al más antiguo. */
export function photosByDay<T extends PhotoRef>(photos: T[]): PhotoDay<T>[] {
  const groups: PhotoDay<T>[] = [];
  for (const p of [...photos].sort(newestFirst)) {
    const day = isoDate(p.date);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.photos.push(p);
    else groups.push({ day, date: p.date, photos: [p] });
  }
  return groups;
}

/**
 * Pareja por defecto del comparador. «Después» es `afterId` si existe o la foto más reciente; «antes», la foto más
 * antigua con la misma postura y fecha anterior o, si no la hay, la más antigua de las demás (y si esa fuera posterior, se
 * intercambian: «antes» es siempre la más antigua de las dos). `null` con menos de dos fotos.
 */
export function defaultComparison(photos: PhotoRef[], afterId?: string): { beforeId: string; afterId: string } | null {
  if (photos.length < 2) return null;
  const sorted = [...photos].sort(newestFirst);
  const after = sorted.find((p) => p.id === afterId) ?? sorted[0];
  const others = sorted.filter((p) => p.id !== after.id).reverse(); // de la más antigua a la más reciente
  const before = others.find((p) => p.pose === after.pose && p.date < after.date) ?? others[0];
  // «Antes» nunca es posterior a «después»: si se parte de la foto más antigua, se intercambian.
  return before.date > after.date ? { beforeId: after.id, afterId: before.id } : { beforeId: before.id, afterId: after.id };
}

/** Texto con los días que separan dos fotos. */
export function describeGap(days: number): string {
  const n = Math.abs(days);
  if (n === 0) return 'Las dos fotos son del mismo día';
  return n === 1 ? '1 día entre las dos fotos' : `${n} días entre las dos fotos`;
}
