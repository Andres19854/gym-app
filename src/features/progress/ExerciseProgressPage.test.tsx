import { screen, within } from '@testing-library/react';
import { ExerciseProgressPage } from './ExerciseProgressPage';
import { updateSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 12));
});
afterEach(() => vi.useRealTimers());

const renderExercise = (id: string) => renderAt(`/progress/exercise/${id}`, { '/progress/exercise/:id': <ExerciseProgressPage /> });

async function seedBench() {
  await createFinishedWorkout({ startedAt: at(2026, 6, 1), sets: [{ exerciseId: 'press-banca', weightKg: 50, reps: 8 }] });
  await createFinishedWorkout({
    startedAt: at(2026, 11, 20),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  return createFinishedWorkout({ startedAt: at(2026, 12, 7), sets: [{ exerciseId: 'press-banca', weightKg: 70, reps: 8 }] });
}

test('muestra la gráfica con resumen, cambia de métrica y de periodo', async () => {
  await seedBench();
  const { user } = renderExercise('press-banca');
  expect(await screen.findByRole('heading', { level: 1, name: 'Press de banca' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: '1RM estimado' })).toBeChecked();
  expect(screen.getByRole('radio', { name: '3M' })).toBeChecked();
  expect(screen.getByText(/fórmula de Epley/)).toBeInTheDocument();
  expect(screen.getByText('Último: 88,67 kg · +12,67 kg en el periodo')).toBeInTheDocument();
  expect(within(screen.getByRole('table', { name: '1RM estimado por sesión' })).getAllByRole('row')).toHaveLength(3);

  await user.click(screen.getByRole('radio', { name: 'Todo' }));
  expect(screen.getByText('Último: 88,67 kg · +25,34 kg en el periodo')).toBeInTheDocument();

  await user.click(screen.getByRole('radio', { name: 'Volumen' }));
  expect(screen.getByRole('table', { name: 'Volumen por sesión' })).toBeInTheDocument();
  expect(screen.getByText(/el calentamiento no cuenta/)).toBeInTheDocument();
  expect(screen.getByText('Último: 560 kg · +160 kg en el periodo')).toBeInTheDocument();

  await user.click(screen.getByRole('radio', { name: '1M' }));
  await user.click(screen.getByRole('radio', { name: 'Peso máximo' }));
  expect(screen.getByText('Último: 70 kg · +10 kg en el periodo')).toBeInTheDocument();
});

test('tabla de récords e historial de series', async () => {
  const last = await seedBench();
  const { user } = renderExercise('press-banca');
  const records = await screen.findByRole('table', { name: 'Récords' });
  expect(within(records).getByRole('row', { name: /1RM estimado/ })).toHaveTextContent('88,67 kg');
  expect(within(records).getByRole('row', { name: 'Mejor peso a 8 reps 70 kg' })).toBeInTheDocument();
  expect(within(records).getByRole('row', { name: 'Mejor peso a 10 reps —' })).toBeInTheDocument();
  expect(within(records).getByRole('row', { name: /Más volumen en una sesión/ })).toHaveTextContent('560 kg');

  const sessions = screen.getAllByRole('article');
  expect(sessions).toHaveLength(3);
  expect(within(sessions[1]).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['40 kg × 10 · Calentamiento', '60 kg × 8']);
  await user.click(within(sessions[0]).getByRole('link'));
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${last}`);
});

test('respeta la unidad de los ajustes', async () => {
  await updateSettings({ unit: 'lb' });
  await seedBench();
  renderExercise('press-banca');
  expect(await screen.findByText(/^Último: 195,5 lb/)).toBeInTheDocument();
});

test('ejercicio sin sesiones: explica qué hacer', async () => {
  renderExercise('sentadilla');
  expect(await screen.findByRole('heading', { name: 'Aún no hay sesiones' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});

test('ejercicio inexistente', async () => {
  renderExercise('no-existe');
  expect(await screen.findByRole('heading', { name: 'Ejercicio no encontrado' })).toBeInTheDocument();
});
