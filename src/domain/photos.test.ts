import { defaultComparison, describeGap, fitWithin, photosByDay, poseLabel } from './photos';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

test('fitWithin limita el lado largo a 1280 px sin agrandar', () => {
  expect(fitWithin(4032, 3024)).toEqual({ width: 1280, height: 960 });
  expect(fitWithin(3024, 4032)).toEqual({ width: 960, height: 1280 });
  expect(fitWithin(1280, 720)).toEqual({ width: 1280, height: 720 });
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  expect(fitWithin(5000, 3)).toEqual({ width: 1280, height: 1 });
  expect(fitWithin(2000, 1000, 500)).toEqual({ width: 500, height: 250 });
  expect(fitWithin(0, 600)).toBeNull();
  expect(fitWithin(Number.NaN, 600)).toBeNull();
});

test('photosByDay agrupa por día, del más reciente, y ordena las posturas', () => {
  const photos = [
    { id: 'l1', date: at(2026, 12, 1), pose: 'lado' as const },
    { id: 'f8', date: at(2026, 12, 8), pose: 'frente' as const },
    { id: 'f1', date: at(2026, 12, 1), pose: 'frente' as const },
    { id: 'e1', date: at(2026, 12, 1), pose: 'espalda' as const },
  ];
  expect(photosByDay(photos).map((g) => [g.day, g.photos.map((p) => p.id)])).toEqual([
    ['2026-12-08', ['f8']],
    ['2026-12-01', ['f1', 'l1', 'e1']],
  ]);
  expect(photosByDay([])).toEqual([]);
});

test('defaultComparison: la más reciente frente a la más antigua de la misma postura', () => {
  const photos = [
    { id: 'f-oct', date: at(2026, 10, 1), pose: 'frente' as const },
    { id: 'l-sep', date: at(2026, 9, 1), pose: 'lado' as const },
    { id: 'f-nov', date: at(2026, 11, 1), pose: 'frente' as const },
    { id: 'f-dic', date: at(2026, 12, 1), pose: 'frente' as const },
  ];
  expect(defaultComparison(photos)).toEqual({ beforeId: 'f-oct', afterId: 'f-dic' });
  expect(defaultComparison(photos, 'f-nov')).toEqual({ beforeId: 'f-oct', afterId: 'f-nov' });
  // desde la foto más antigua: «antes» sigue siendo la más antigua de las dos
  expect(defaultComparison(photos, 'l-sep')).toEqual({ beforeId: 'l-sep', afterId: 'f-oct' });
  expect(defaultComparison(photos, 'no-existe')).toEqual({ beforeId: 'f-oct', afterId: 'f-dic' });
  expect(defaultComparison([photos[0]])).toBeNull();
});

test('poseLabel y describeGap', () => {
  expect(poseLabel('espalda')).toBe('Espalda');
  expect(describeGap(0)).toBe('Las dos fotos son del mismo día');
  expect(describeGap(1)).toBe('1 día entre las dos fotos');
  expect(describeGap(-61)).toBe('61 días entre las dos fotos');
});
