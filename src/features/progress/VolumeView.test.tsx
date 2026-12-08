import { screen, within } from '@testing-library/react';
import { VolumeView } from './VolumeView';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 12)); // miércoles
});
afterEach(() => vi.useRealTimers());

const renderVolume = () => renderAt('/progress', { '/progress': <VolumeView /> });

test('tabla de series por músculo y semana con la regla de conteo', async () => {
  // Press de banca: pecho (principal), tríceps y hombros (secundarios)
  await createFinishedWorkout({
    startedAt: at(2026, 12, 8),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  // lunes 7 a las 00:30: misma semana que el martes 8; domingo 6 a las 23:30: semana anterior
  await createFinishedWorkout({ startedAt: at(2026, 12, 7, 0, 30), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await createFinishedWorkout({ startedAt: at(2026, 12, 6, 23, 30), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await createFinishedWorkout({ startedAt: at(2026, 9, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  renderVolume();

  const table = await screen.findByRole('table', { name: 'Series de trabajo por grupo muscular, últimas 8 semanas' });
  expect(screen.getByText(/0,5 para cada secundario/)).toBeInTheDocument();
  expect(screen.getByText(/cuántas series de trabajo hace cada grupo muscular/)).toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Esta semana' })).toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Semana del 30 nov' })).toBeInTheDocument();
  const chest = within(table).getByRole('row', { name: /^Pecho/ });
  const cells = within(chest).getAllByRole('cell');
  expect(cells.map((c) => c.textContent)).toEqual(['0', '0', '0', '0', '0', '0', '1', '2']);
  expect(cells[7]).toHaveClass('heat-4');
  const triceps = within(within(table).getByRole('row', { name: /^Tríceps/ })).getAllByRole('cell');
  expect(triceps.slice(6).map((c) => c.textContent)).toEqual(['0,5', '1']);
  expect(within(table).queryByRole('row', { name: /^Cuádriceps/ })).toBeNull(); // fuera de las 8 semanas
});

test('sin series recientes: explica qué hacer', async () => {
  renderVolume();
  expect(await screen.findByRole('heading', { name: 'Sin series en las últimas 8 semanas' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});
