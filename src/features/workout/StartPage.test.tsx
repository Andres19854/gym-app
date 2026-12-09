import { screen, waitFor } from '@testing-library/react';
import { StartPage } from './StartPage';
import { getActiveWorkout, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout, createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderStart = () => renderAt('/', { '/': <StartPage /> });

test('sin rutinas invita a crear una y permite el entreno libre', async () => {
  const { user } = renderStart();
  expect(await screen.findByText(/Crea tu primera rutina/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Elegir una plantilla' })).toHaveAttribute('href', '/routines/templates');
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/workout');
  expect(await getActiveWorkout()).toMatchObject({ name: 'Entreno libre' });
});

test('propone la siguiente rutina del ciclo', async () => {
  const pushId = await createRoutineWith('Empuje', []);
  await createRoutineWith('Tirón', []);
  await createFinishedWorkout({
    startedAt: Date.now() - 86_400_000,
    routineId: pushId,
    sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }],
  });
  const { user } = renderStart();
  await user.click(await screen.findByRole('button', { name: 'Empezar siguiente rutina: Tirón' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/workout');
  expect(await getActiveWorkout()).toMatchObject({ name: 'Tirón' });
});

test('con un entreno en curso muestra Continuar en lugar de los botones de empezar', async () => {
  await startWorkout();
  renderStart();
  expect(await screen.findByRole('link', { name: 'Continuar' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Entreno libre' })).not.toBeInTheDocument();
});

test('resumen semanal y recordatorio de copia de seguridad', async () => {
  for (let i = 0; i < 3; i++) {
    await createFinishedWorkout({ startedAt: Date.now() - (i + 1) * 1000, sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  }
  renderStart();
  expect(await screen.findByLabelText('Días entrenados esta semana')).toHaveTextContent('1');
  expect(screen.getByLabelText('Volumen esta semana')).toHaveTextContent('1500 kg');
  expect(screen.getByLabelText('Racha en semanas')).toHaveTextContent('1');
  expect(screen.getByText('Haz una copia de seguridad de tus datos.')).toBeInTheDocument();
});

test('con un entreno en curso se puede descartar tras confirmar', async () => {
  await startWorkout();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const { user } = renderStart();
  await user.click(await screen.findByRole('button', { name: 'Descartar' }));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(await getActiveWorkout()).toBeDefined();
  await user.click(screen.getByRole('button', { name: 'Descartar' }));
  await waitFor(async () => expect(await getActiveWorkout()).toBeUndefined());
  expect(await screen.findByRole('button', { name: 'Entreno libre' })).toBeInTheDocument();
});
