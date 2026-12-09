import { screen, within } from '@testing-library/react';
import { HistoryList } from './HistoryList';
import { startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const renderHistory = () => renderAt('/progress', { '/progress': <HistoryList /> });

test('el historial agrupa los entrenos terminados por mes y enlaza al detalle', async () => {
  const nov = await createFinishedWorkout({ startedAt: at(2026, 11, 20), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await createFinishedWorkout({ startedAt: at(2026, 12, 1), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await startWorkout();
  const { user } = renderHistory();
  const dic = await screen.findByRole('region', { name: 'diciembre de 2026' });
  expect(within(dic).getByRole('link')).toHaveTextContent('Press de banca');
  const novRegion = screen.getByRole('region', { name: 'noviembre de 2026' });
  expect(within(novRegion).getByRole('link')).toHaveTextContent('vie, 20 nov 2026 · 1:00:00');
  expect(screen.getAllByRole('link')).toHaveLength(2); // el entreno en curso no aparece
  await user.click(within(novRegion).getByRole('link'));
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${nov}`);
});

test('historial vacío: explica qué hacer', async () => {
  renderHistory();
  expect(await screen.findByRole('heading', { name: 'Aún no hay entrenos' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});
