import {
  cleanLog, currentAverage, dayBounds, daysBetween, describeMeasurements, describeSince, formatDayLabel, formatSignedWeight, hasMeasurements, isValidBodyFat, isValidBodyWeight,
  isValidMeasurement, measurementForm, measurementSeries, movingAverage, parseMeasurementForm, weightChange, weightChangeTitle, weightChart, weightEntries,
  type WeightEntry,
} from './body';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const entry = (y: number, m: number, d: number, weightKg: number): WeightEntry => ({ id: `${y}-${m}-${d}`, date: at(y, m, d), weightKg });

test('dayBounds da medianoche, mediodía y el día siguiente en hora local', () => {
  expect(dayBounds('2026-12-08')).toEqual({ start: at(2026, 12, 8, 0), end: at(2026, 12, 9, 0), noon: at(2026, 12, 8) });
  // El día del cambio de hora en Europa (25 de octubre de 2026) dura 25 h en Madrid: el final es igualmente la medianoche siguiente
  expect(dayBounds('2026-10-25')?.end).toBe(at(2026, 10, 26, 0));
  expect(dayBounds('2026-02-30')).toBeNull();
  expect(dayBounds('8/12/2026')).toBeNull();
  expect(dayBounds('')).toBeNull();
});

test('daysBetween cuenta días naturales aunque cambie la hora', () => {
  expect(daysBetween(at(2026, 12, 1), at(2026, 12, 8))).toBe(7);
  expect(daysBetween(at(2026, 12, 8, 23), at(2026, 12, 9, 0))).toBe(1);
  expect(daysBetween(at(2026, 3, 28), at(2026, 3, 30))).toBe(2); // cruza el cambio de hora de marzo
  expect(daysBetween(at(2026, 10, 24), at(2026, 10, 26))).toBe(2); // y el de octubre
  expect(daysBetween(at(2026, 12, 8), at(2026, 12, 1))).toBe(-7);
});

test('validación de peso, % de grasa y medidas', () => {
  expect(isValidBodyWeight(72.5)).toBe(true);
  expect(isValidBodyWeight(19.9)).toBe(false);
  expect(isValidBodyWeight(400.1)).toBe(false);
  expect(isValidBodyWeight(Number.NaN)).toBe(false);
  expect(isValidBodyFat(18)).toBe(true);
  expect(isValidBodyFat(1)).toBe(false);
  expect(isValidBodyFat(71)).toBe(false);
  expect(isValidMeasurement(82.5)).toBe(true);
  expect(isValidMeasurement(4)).toBe(false);
  expect(isValidMeasurement(301)).toBe(false);
});

test('cleanLog quita los campos vacíos y devuelve null si no queda nada', () => {
  expect(cleanLog({ id: 'a', date: 1, weightKg: 80, bodyFatPct: undefined, measurements: { cintura: undefined } })).toEqual({ id: 'a', date: 1, weightKg: 80 });
  expect(cleanLog({ id: 'a', date: 1, measurements: { brazo: 35 } })).toEqual({ id: 'a', date: 1, measurements: { brazo: 35 } });
  expect(cleanLog({ id: 'a', date: 1, measurements: {} })).toBeNull();
  expect(cleanLog({ id: 'a', date: 1 })).toBeNull();
});

test('weightEntries se queda con los registros con peso, en orden de fecha', () => {
  const logs = [
    { id: 'b', date: at(2026, 12, 8), weightKg: 80 },
    { id: 'x', date: at(2026, 12, 7), measurements: { cintura: 82 } },
    { id: 'a', date: at(2026, 12, 1), weightKg: 81 },
  ];
  expect(weightEntries(logs)).toEqual([
    { id: 'a', date: at(2026, 12, 1), weightKg: 81 },
    { id: 'b', date: at(2026, 12, 8), weightKg: 80 },
  ]);
});

test('movingAverage usa los últimos 7 días naturales de cada registro', () => {
  const entries = [entry(2026, 12, 1, 80), entry(2026, 12, 2, 82), entry(2026, 12, 7, 78), entry(2026, 12, 8, 79), entry(2026, 12, 20, 76)];
  expect(movingAverage(entries).map((a) => a.avgKg)).toEqual([
    80, // solo él
    81, // 1 y 2 de diciembre
    80, // del 1 al 7: 80, 82, 78
    (82 + 78 + 79) / 3, // del 2 al 8: el día 1 ya queda fuera
    76, // nada en los 6 días anteriores
  ]);
  expect(movingAverage([])).toEqual([]);
});

test('movingAverage no se descuadra con el cambio de hora de octubre', () => {
  // del 19 al 25 de octubre de 2026 son 7 días naturales aunque el 25 dure 25 h en Madrid
  const entries = [entry(2026, 10, 19, 80), entry(2026, 10, 25, 78), entry(2026, 10, 26, 77)];
  expect(movingAverage(entries).map((a) => a.avgKg)).toEqual([80, 79, 77.5]);
});

test('weightChart recorta al rango pero la media cuenta los días anteriores', () => {
  const now = at(2026, 12, 9);
  const entries = [entry(2026, 9, 1, 90), entry(2026, 9, 5, 84), entry(2026, 9, 9, 82), entry(2026, 12, 8, 80)];
  const oneMonth = weightChart(entries, '1M', now, 'kg');
  expect(oneMonth.points).toEqual([{ t: at(2026, 12, 8), value: 80 }]);
  expect(oneMonth.average).toEqual([{ t: at(2026, 12, 8), value: 80 }]);
  const all = weightChart(entries, 'todo', now, 'kg');
  expect(all.points.map((p) => p.value)).toEqual([90, 84, 82, 80]);
  expect(all.average.map((p) => p.value)).toEqual([90, 87, 83, 80]);
  // 3 meses desde el 9 de diciembre empiezan el 9 de septiembre a mediodía: entran el 9 de sept. (la media incluye el día 5)
  const threeMonths = weightChart(entries, '3M', now, 'kg');
  expect(threeMonths.points.map((p) => p.value)).toEqual([82, 80]);
  expect(threeMonths.average.map((p) => p.value)).toEqual([83, 80]);
  expect(weightChart([entry(2026, 12, 8, 80)], 'todo', now, 'lb').points[0].value).toBe(176.4);
});

test('weightChange compara con el registro más reciente de hace al menos 30 días', () => {
  expect(weightChange([])).toBeNull();
  expect(weightChange([entry(2026, 11, 20, 82), entry(2026, 12, 8, 80)])).toBeNull(); // solo 18 días
  const entries = [entry(2026, 10, 1, 85), entry(2026, 11, 5, 82.4), entry(2026, 11, 20, 81), entry(2026, 12, 8, 80.1)];
  expect(weightChange(entries)).toEqual({ changeKg: -2.3, fromDate: at(2026, 11, 5), fromKg: 82.4, days: 33 });
  expect(weightChange([entry(2026, 11, 8, 79), entry(2026, 12, 8, 80)])).toEqual({ changeKg: 1, fromDate: at(2026, 11, 8), fromKg: 79, days: 30 });
});

test('weightChangeTitle: «En 30 días» hasta 45 días; más atrás, la fecha de la referencia', () => {
  const change = (days: number, fromDate: number) => ({ changeKg: -1, fromDate, fromKg: 81, days });
  expect(weightChangeTitle(change(30, at(2026, 11, 8)))).toBe('En 30 días');
  expect(weightChangeTitle(change(45, at(2026, 10, 24)))).toBe('En 30 días');
  expect(weightChangeTitle(change(68, at(2026, 10, 1)))).toBe('Desde el 1 oct');
  // con pesajes solo en octubre y diciembre, la referencia es la de octubre (68 días)
  const gap = weightChange([entry(2026, 10, 1, 85), entry(2026, 12, 8, 80)]);
  expect(gap && weightChangeTitle(gap)).toBe('Desde el 1 oct');
});

test('currentAverage: la media de 7 días solo si el último pesaje tiene 7 días o menos', () => {
  const entries = [entry(2026, 12, 1, 81), entry(2026, 12, 2, 80)];
  expect(currentAverage([], at(2026, 12, 9))).toBeNull();
  expect(currentAverage(entries, at(2026, 12, 9, 9))).toBe(80.5); // 7 días después del 2
  expect(currentAverage(entries, at(2026, 12, 10, 9))).toBeNull(); // 8 días: ya no es «actual»
});

test('formatDayLabel', () => {
  expect(formatDayLabel('2026-12-09')).toBe('mié, 9 dic');
  expect(formatDayLabel('2026-03-29')).toBe('dom, 29 mar');
});

test('formatSignedWeight', () => {
  expect(formatSignedWeight(-2.3, 'kg')).toBe('−2,3 kg');
  expect(formatSignedWeight(1, 'kg')).toBe('+1 kg');
  expect(formatSignedWeight(0, 'kg')).toBe('0 kg');
  expect(formatSignedWeight(-1, 'lb')).toBe('−2,2 lb');
});

test('series y resumen de medidas', () => {
  const logs = [
    { id: 'b', date: at(2026, 12, 8), measurements: { cintura: 82 }, bodyFatPct: 18 },
    { id: 'a', date: at(2026, 11, 8), measurements: { cintura: 84.5, brazo: 35 } },
    { id: 'c', date: at(2026, 12, 9), weightKg: 80 },
  ];
  expect(measurementSeries(logs, 'cintura')).toEqual([
    { t: at(2026, 11, 8), value: 84.5 },
    { t: at(2026, 12, 8), value: 82 },
  ]);
  expect(measurementSeries(logs, 'grasa')).toEqual([{ t: at(2026, 12, 8), value: 18 }]);
  expect(measurementSeries(logs, 'cuello')).toEqual([]);
  expect(hasMeasurements(logs[0])).toBe(true);
  expect(hasMeasurements(logs[2])).toBe(false);
  expect(describeMeasurements(logs[1])).toBe('Cintura 84,5 cm · Brazo 35 cm');
  expect(describeMeasurements(logs[0])).toBe('Cintura 82 cm · % de grasa 18 %');
});

test('formulario de medidas: valores iniciales y lectura', () => {
  const form = measurementForm({ id: 'a', date: 1, measurements: { cintura: 84.5 }, bodyFatPct: 18 });
  expect(form.cintura).toBe('84,5');
  expect(form.grasa).toBe('18');
  expect(form.brazo).toBe('');
  expect(measurementForm(undefined).cintura).toBe('');

  expect(parseMeasurementForm({ ...form, brazo: ' 35,25 ' })).toEqual({
    ok: true,
    values: { bodyFatPct: 18, measurements: { cintura: 84.5, brazo: 35.25 } },
  });
  expect(parseMeasurementForm({ ...form, grasa: '' })).toEqual({ ok: true, values: { measurements: { cintura: 84.5 } } });
  expect(parseMeasurementForm({ ...form, cintura: 'mucho', grasa: '90' })).toEqual({ ok: false, invalid: ['cintura', 'grasa'] });
  expect(parseMeasurementForm(measurementForm(undefined))).toEqual({ ok: true, values: { measurements: {} } });
});

test('describeSince resume el último valor y el cambio desde el primero', () => {
  const cm = (v: number) => `${String(v).replace('.', ',')} cm`;
  expect(describeSince([], cm)).toBe('Sin registros');
  expect(describeSince([{ t: at(2026, 11, 8), value: 84.5 }], cm)).toBe('Último: 84,5 cm · primer registro');
  expect(describeSince([{ t: at(2026, 11, 8), value: 84.5 }, { t: at(2026, 12, 8), value: 82 }], cm)).toBe('Último: 82 cm · −2,5 cm desde el 8 nov');
  expect(describeSince([{ t: at(2026, 11, 8), value: 35 }, { t: at(2026, 12, 8), value: 35.5 }], cm)).toBe('Último: 35,5 cm · +0,5 cm desde el 8 nov');
  expect(describeSince([{ t: at(2026, 11, 8), value: 35 }, { t: at(2026, 12, 8), value: 35 }], cm)).toBe('Último: 35 cm · sin cambios desde el 8 nov');
});
