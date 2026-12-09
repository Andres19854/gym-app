import { screen, waitFor } from '@testing-library/react';
import { SummaryPage } from './SummaryPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout, createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const DAY = 86_400_000;
const renderSummary = (id: string) => renderAt(`/workout/summary/${id}`, { '/workout/summary/:id': <SummaryPage /> });

test('muestra estadísticas y récords, y actualiza la rutina', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 1 }]);
  const start = Date.now() - 7 * DAY;
  await createFinishedWorkout({ startedAt: start, routineId, sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const id = await createFinishedWorkout({
    startedAt: start + 3 * DAY,
    routineId,
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 70, reps: 8 },
    ],
  });
  const { user } = renderSummary(id);
  expect(await screen.findByRole('heading', { name: '¡Entreno terminado!' })).toBeInTheDocument();
  expect(screen.getByLabelText('Duración del entreno')).toHaveTextContent('1:00:00');
  expect(screen.getByLabelText('Series completadas')).toHaveTextContent('2');
  expect(screen.getByLabelText('Volumen total')).toHaveTextContent('560 kg');
  expect(await screen.findByText('Press de banca: nuevo 1RM estimado: 88,67 kg')).toBeInTheDocument();
  expect(screen.getByText('Press de banca: más peso para 8 reps: 70 kg')).toBeInTheDocument();
  expect(screen.getByText('Press de banca: más volumen en una sesión: 560 kg')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Actualizar rutina con los pesos de hoy' }));
  expect(await screen.findByRole('button', { name: 'Rutina actualizada ✓' })).toBeDisabled();
  expect((await db.routines.get(routineId))?.exercises[0].targetWeightKg).toBe(70);

  await user.click(screen.getByRole('button', { name: 'Listo' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/');
});

test('entreno inexistente', async () => {
  renderSummary('no-existe');
  expect(await screen.findByRole('heading', { level: 2, name: 'Entreno no encontrado' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver el historial' })).toHaveAttribute('href', '/progress?vista=historial');
});

test('muestra un error si no se puede actualizar la rutina', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 1 }]);
  const id = await createFinishedWorkout({ startedAt: Date.now() - DAY, routineId, sets: [{ exerciseId: 'press-banca', weightKg: 70, reps: 8 }] });
  const { user } = renderSummary(id);
  await screen.findByRole('heading', { name: '¡Entreno terminado!' });
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('No se pudo guardar'));
  await user.click(screen.getByRole('button', { name: 'Actualizar rutina con los pesos de hoy' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar');
  expect(screen.getByRole('button', { name: 'Actualizar rutina con los pesos de hoy' })).toBeEnabled();
});

test('cada récord enlaza al progreso del ejercicio', async () => {
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
  await createFinishedWorkout({ startedAt: at(2025, 6, 1), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const id = await createFinishedWorkout({ startedAt: at(2025, 6, 4), sets: [{ exerciseId: 'press-banca', weightKg: 70, reps: 8 }] });
  const { user } = renderSummary(id);
  await user.click(await screen.findByRole('link', { name: 'Press de banca: nuevo 1RM estimado: 88,67 kg' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/progress/exercise/press-banca');
});

test('el resumen explica qué son los récords hasta que se cierra el consejo', async () => {
  const id = await createFinishedWorkout({ startedAt: Date.now() - DAY, sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const { user } = renderSummary(id);
  const tip = await screen.findByRole('complementary', { name: 'Consejo: Qué son los récords' });
  expect(tip).toHaveTextContent('punto de partida');
  await user.click(screen.getByRole('button', { name: 'Entendido' }));
  await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  expect((await db.settings.get('settings'))?.tipsDismissed).toEqual(['summary']);
});
