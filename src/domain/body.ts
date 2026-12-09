import type { BodyLog, MeasurementKey } from '../db/types';
import { rangeStart, type ChartPoint, type RangeId } from './exerciseProgress';
import { formatShortDate, isoDate } from './format';
import { formatNumber, formatWeight, toDisplay, type Unit } from './units';
import { parseDecimal } from './validation';

const DAY_MS = 86_400_000;

/** Lo que se puede dibujar en la gráfica de medidas: un perímetro (cm) o el % de grasa. */
export type BodyMetric = MeasurementKey | 'grasa';

/** Perímetros en el orden del formulario y de la gráfica, y al final el % de grasa. */
export const BODY_METRICS: { id: BodyMetric; label: string; unit: 'cm' | '%' }[] = [
  { id: 'cintura', label: 'Cintura', unit: 'cm' },
  { id: 'cadera', label: 'Cadera', unit: 'cm' },
  { id: 'pecho', label: 'Pecho', unit: 'cm' },
  { id: 'brazo', label: 'Brazo', unit: 'cm' },
  { id: 'muslo', label: 'Muslo', unit: 'cm' },
  { id: 'gemelo', label: 'Gemelo', unit: 'cm' },
  { id: 'cuello', label: 'Cuello', unit: 'cm' },
  { id: 'grasa', label: '% de grasa', unit: '%' },
];

/** Límites de lo que se acepta al guardar (el peso, en kg). */
export const BODY_LIMITS = {
  weightKg: { min: 20, max: 400 },
  bodyFatPct: { min: 2, max: 70 },
  cm: { min: 5, max: 300 },
} as const;

const within = (n: number, { min, max }: { min: number; max: number }) => Number.isFinite(n) && n >= min && n <= max;
export const isValidBodyWeight = (kg: number): boolean => within(kg, BODY_LIMITS.weightKg);
export const isValidBodyFat = (pct: number): boolean => within(pct, BODY_LIMITS.bodyFatPct);
export const isValidMeasurement = (cm: number): boolean => within(cm, BODY_LIMITS.cm);

export interface DayBounds {
  /** Medianoche local del día. */
  start: number;
  /** Medianoche local del día siguiente (excluida). */
  end: number;
  /** Mediodía local: la hora con la que se guardan registros y fotos. */
  noon: number;
}

/** Límites del día `AAAA-MM-DD` en hora local; `null` si el día no existe. */
export function dayBounds(day: string): DayBounds | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const noon = new Date(y, mo, d, 12);
  if (noon.getFullYear() !== y || noon.getMonth() !== mo || noon.getDate() !== d) return null;
  return { start: new Date(y, mo, d).getTime(), end: new Date(y, mo, d + 1).getTime(), noon: noon.getTime() };
}

/** Días naturales (hora local) de `from` a `to`; los cambios de hora no lo descuadran. */
export function daysBetween(from: number, to: number): number {
  const a = new Date(from);
  const b = new Date(to);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY_MS);
}

/** El registro sin campos vacíos; `null` si ya no le queda ningún dato. */
export function cleanLog(log: BodyLog): BodyLog | null {
  const measurements = Object.fromEntries(Object.entries(log.measurements ?? {}).filter(([, v]) => v !== undefined));
  const out: BodyLog = { id: log.id, date: log.date };
  if (log.weightKg !== undefined) out.weightKg = log.weightKg;
  if (log.bodyFatPct !== undefined) out.bodyFatPct = log.bodyFatPct;
  if (Object.keys(measurements).length > 0) out.measurements = measurements;
  return out.weightKg === undefined && out.bodyFatPct === undefined && !out.measurements ? null : out;
}

export interface WeightEntry {
  id: string;
  date: number;
  weightKg: number;
}

/** Registros con peso, del más antiguo al más reciente. */
export function weightEntries(logs: BodyLog[]): WeightEntry[] {
  return logs
    .flatMap((l) => (l.weightKg === undefined ? [] : [{ id: l.id, date: l.date, weightKg: l.weightKg }]))
    .sort((a, b) => a.date - b.date);
}

/**
 * Media móvil: para cada registro, la media de los registros de sus últimos `days` días naturales (él incluido).
 * Recibe los registros en orden de fecha.
 */
export function movingAverage(entries: WeightEntry[], days = 7): { date: number; avgKg: number }[] {
  return entries.map((e, i) => {
    let sum = 0;
    let count = 0;
    for (let j = i; j >= 0 && daysBetween(entries[j].date, e.date) < days; j--) {
      sum += entries[j].weightKg;
      count++;
    }
    return { date: e.date, avgKg: sum / count };
  });
}

export interface WeightChart {
  points: ChartPoint[];
  average: ChartPoint[];
}

/** Pesos y media móvil de 7 días dentro del rango, en la unidad de visualización. La media usa también los días previos al rango. */
export function weightChart(entries: WeightEntry[], range: RangeId, now: number, unit: Unit): WeightChart {
  const from = rangeStart(range, now);
  const avg = movingAverage(entries);
  return {
    points: entries.filter((e) => e.date >= from).map((e) => ({ t: e.date, value: toDisplay(e.weightKg, unit) })),
    average: avg.filter((a) => a.date >= from).map((a) => ({ t: a.date, value: toDisplay(a.avgKg, unit) })),
  };
}

/** Media de 7 días del último pesaje, o `null` si ese pesaje tiene más de 7 días: entonces ya no dice nada de hoy. */
export function currentAverage(entries: WeightEntry[], now: number, days = 7): number | null {
  const last = entries[entries.length - 1];
  if (!last || daysBetween(last.date, now) > days) return null;
  const avg = movingAverage(entries, days);
  return avg[avg.length - 1].avgKg;
}

/**
 * Ventana del cambio de peso: la referencia es el pesaje más reciente de hace al menos 30 días, y solo se presenta
 * como «En 30 días» si no tiene más de 45. Si es más antigua, la cifra se titula con su fecha («Desde el 8 oct»).
 */
export const CHANGE_DAYS = { min: 30, max: 45 } as const;

export interface WeightChange {
  changeKg: number;
  fromDate: number;
  fromKg: number;
  /** Días naturales entre la referencia y el último pesaje. */
  days: number;
}

/** Cambio del último peso frente al registro más reciente de al menos 30 días antes; `null` si aún no lo hay. */
export function weightChange(entries: WeightEntry[]): WeightChange | null {
  const last = entries[entries.length - 1];
  if (!last) return null;
  const ref = [...entries].reverse().find((e) => daysBetween(e.date, last.date) >= CHANGE_DAYS.min);
  if (!ref) return null;
  return {
    changeKg: Math.round((last.weightKg - ref.weightKg) * 100) / 100,
    fromDate: ref.date,
    fromKg: ref.weightKg,
    days: daysBetween(ref.date, last.date),
  };
}

/** Título de la cifra del cambio: «En 30 días» si la referencia tiene de 30 a 45 días; si no, «Desde el 8 oct». */
export function weightChangeTitle(change: WeightChange): string {
  return change.days <= CHANGE_DAYS.max ? 'En 30 días' : `Desde el ${formatShortDate(change.fromDate)}`;
}

/** «+0,4 kg», «−1,2 kg» o «0 kg». */
export function formatSignedWeight(kg: number, unit: Unit): string {
  const shown = toDisplay(Math.abs(kg), unit);
  if (shown === 0) return formatWeight(0, unit);
  return `${kg > 0 ? '+' : '−'}${formatNumber(shown)} ${unit}`;
}

export function bodyMetricValue(log: BodyLog, metric: BodyMetric): number | undefined {
  return metric === 'grasa' ? log.bodyFatPct : log.measurements?.[metric];
}

export function hasMeasurements(log: BodyLog): boolean {
  return BODY_METRICS.some((m) => bodyMetricValue(log, m.id) !== undefined);
}

/** Puntos de una medida, del más antiguo al más reciente. */
export function measurementSeries(logs: BodyLog[], metric: BodyMetric): ChartPoint[] {
  return logs
    .flatMap((l) => {
      const v = bodyMetricValue(l, metric);
      return v === undefined ? [] : [{ t: l.date, value: v }];
    })
    .sort((a, b) => a.t - b.t);
}

/** «Último: 82 cm · −2,5 cm desde el 8 nov»: último valor y cambio desde el primer registro. */
export function describeSince(series: ChartPoint[], format: (value: number) => string): string {
  if (series.length === 0) return 'Sin registros';
  const last = series[series.length - 1].value;
  if (series.length === 1) return `Último: ${format(last)} · primer registro`;
  const change = Math.round((last - series[0].value) * 100) / 100;
  const since = `desde el ${formatShortDate(series[0].t)}`;
  if (change === 0) return `Último: ${format(last)} · sin cambios ${since}`;
  return `Último: ${format(last)} · ${change > 0 ? '+' : '−'}${format(Math.abs(change))} ${since}`;
}

export function formatMetric(value: number, metric: BodyMetric): string {
  return `${formatNumber(value)} ${metric === 'grasa' ? '%' : 'cm'}`;
}

/** «Cintura 82 cm · Brazo 35,5 cm · % de grasa 18 %» */
export function describeMeasurements(log: BodyLog): string {
  return BODY_METRICS.flatMap((m) => {
    const v = bodyMetricValue(log, m.id);
    return v === undefined ? [] : [`${m.label} ${formatMetric(v, m.id)}`];
  }).join(' · ');
}

export type MeasurementForm = Record<BodyMetric, string>;

const toText = (v: number | undefined): string => (v === undefined ? '' : String(v).replace('.', ','));

/** Valores del formulario de un día (vacíos si no hay registro). */
export function measurementForm(log: BodyLog | undefined): MeasurementForm {
  return Object.fromEntries(BODY_METRICS.map((m) => [m.id, toText(log && bodyMetricValue(log, m.id))])) as MeasurementForm;
}

export interface MeasurementValues {
  bodyFatPct?: number;
  measurements: Partial<Record<MeasurementKey, number>>;
}

export type MeasurementParse = { ok: true; values: MeasurementValues } | { ok: false; invalid: BodyMetric[] };

/** Lee el formulario: los campos vacíos se omiten; los no válidos se devuelven para marcarlos. */
export function parseMeasurementForm(form: MeasurementForm): MeasurementParse {
  const values: MeasurementValues = { measurements: {} };
  const invalid: BodyMetric[] = [];
  for (const m of BODY_METRICS) {
    const text = form[m.id].trim();
    if (text === '') continue;
    const n = parseDecimal(text);
    if (m.id === 'grasa') {
      if (n === null || !isValidBodyFat(n)) invalid.push(m.id);
      else values.bodyFatPct = n;
    } else if (n === null || !isValidMeasurement(n)) invalid.push(m.id);
    else values.measurements[m.id] = n;
  }
  return invalid.length ? { ok: false, invalid } : { ok: true, values };
}

/** «mié, 9 dic»: el día de un formulario (`AAAA-MM-DD`) en los mensajes de «guardado». */
export function formatDayLabel(day: string): string {
  const bounds = dayBounds(day);
  return bounds ? new Date(bounds.noon).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }) : day;
}

/** Clave del día de un registro (hora local). */
export const logDay = (log: Pick<BodyLog, 'date'>): string => isoDate(log.date);
