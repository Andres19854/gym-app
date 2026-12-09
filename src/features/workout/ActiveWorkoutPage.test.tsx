import { screen, waitFor, within } from '@testing-library/react';
import { ActiveWorkoutPage } from './ActiveWorkoutPage';
import { db } from '../../db/db';
import { addExerciseToWorkout, getWorkoutSets, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout, createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderWorkout = () => renderAt('/workout', { '/workout': <ActiveWorkoutPage /> });

test('sin entreno en curso', async () => {
  renderWorkout();
  expect(await screen.findByText('No hay ningún entreno en curso.')).toBeInTheDocument();
});

test('registra una serie y arranca el descanso', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 2, restSec: 60, targetWeightKg: 50 }]);
  const workoutId = await startWorkout(routineId);
  const { user } = renderWorkout();
  const card = await screen.findByRole('region', { name: 'Press de banca' });
  expect(within(card).getAllByTestId('set-row')).toHaveLength(2);

  const weight = within(card).getByLabelText('Peso serie 1');
  await user.clear(weight);
  await user.type(weight, '52,5');
  await user.tab();
  await waitFor(async () => expect((await getWorkoutSets(workoutId))[0].weightKg).toBe(52.5));

  await user.click(within(card).getByRole('button', { name: 'Completar serie 1' }));
  expect(await screen.findByRole('timer', { name: 'Descanso' })).toHaveTextContent('1:00');
  expect((await getWorkoutSets(workoutId))[0].completed).toBe(true);
});

test('en una superserie el descanso solo arranca tras el último ejercicio', async () => {
  const routineId = await createRoutineWith('Pierna', [
    { exerciseId: 'sentadilla', sets: 1, supersetGroup: 'g' },
    { exerciseId: 'prensa', sets: 1, supersetGroup: 'g', restSec: 120 },
  ]);
  const workoutId = await startWorkout(routineId);
  const { user } = renderWorkout();
  const squat = await screen.findByRole('region', { name: 'Sentadilla' });
  await user.click(within(squat).getByRole('button', { name: 'Completar serie 1' }));
  await waitFor(async () => expect((await getWorkoutSets(workoutId)).filter((s) => s.completed)).toHaveLength(1));
  expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  const press = screen.getByRole('region', { name: 'Prensa de piernas' });
  await user.click(within(press).getByRole('button', { name: 'Completar serie 1' }));
  expect(await screen.findByRole('timer', { name: 'Descanso' })).toHaveTextContent('2:00');
});

test('aplica la sugerencia de progresión', async () => {
  await createFinishedWorkout({
    startedAt: Date.now() - 86_400_000,
    sets: [
      { exerciseId: 'press-banca', weightKg: 50, reps: 12 },
      { exerciseId: 'press-banca', weightKg: 50, reps: 12 },
    ],
  });
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 2 }]);
  const workoutId = await startWorkout(routineId);
  const { user } = renderWorkout();
  await user.click(await screen.findByRole('button', { name: '↑ Prueba 52,5 kg × 8' }));
  await waitFor(async () =>
    expect((await getWorkoutSets(workoutId)).map((s) => [s.weightKg, s.reps])).toEqual([[52.5, 8], [52.5, 8]]),
  );
});

test('añade un ejercicio y termina el entreno', async () => {
  const workoutId = await startWorkout();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWorkout();
  await user.click(await screen.findByRole('button', { name: '+ Añadir ejercicio' }));
  await user.type(screen.getByLabelText('Buscar ejercicio'), 'sentadilla');
  await user.click(await screen.findByRole('button', { name: 'Sentadilla' }));
  const card = await screen.findByRole('region', { name: 'Sentadilla' });
  // Las series nuevas llegan en una consulta en vivo aparte: la tarjeta puede pintarse un instante sin filas.
  await user.click(await within(card).findByRole('button', { name: 'Completar serie 1' }));
  await waitFor(() =>
    expect(within(card).getByRole('button', { name: 'Completar serie 1' })).toHaveAttribute('aria-pressed', 'true'),
  );
  await user.click(screen.getByRole('button', { name: 'Terminar' }));
  expect((await screen.findByTestId('location')).textContent).toBe(`/workout/summary/${workoutId}`);
  expect(confirm).toHaveBeenCalledWith('Hay 2 series sin completar que se descartarán. ¿Terminar el entreno?');
  expect(await db.workouts.get(workoutId)).toMatchObject({ status: 'finished' });
  expect(await getWorkoutSets(workoutId)).toHaveLength(1);
});

test('terminar sin series completadas ofrece descartar', async () => {
  const workoutId = await startWorkout();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWorkout();
  await user.click(await screen.findByRole('button', { name: 'Terminar' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/');
  expect(await db.workouts.get(workoutId)).toBeUndefined();
});

test('menú del ejercicio: superserie y quitar', async () => {
  const workoutId = await startWorkout();
  await addExerciseToWorkout(workoutId, 'sentadilla');
  await addExerciseToWorkout(workoutId, 'prensa');
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWorkout();

  await user.click(await screen.findByRole('button', { name: 'Opciones de Sentadilla' }));
  await user.click(screen.getByRole('button', { name: '🔗 Superserie con el siguiente' }));
  await waitFor(async () => {
    const w = await db.workouts.get(workoutId);
    expect(w!.exercises[0].supersetGroup).toEqual(expect.any(String));
    expect(w!.exercises[1].supersetGroup).toBe(w!.exercises[0].supersetGroup);
  });

  await user.click(screen.getByRole('button', { name: 'Opciones de Prensa de piernas' }));
  await user.click(screen.getByRole('button', { name: '🗑️ Quitar ejercicio' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Prensa de piernas' })).not.toBeInTheDocument());
});

test('pide mantener la pantalla encendida durante el entreno y la libera al salir', async () => {
  const release = vi.fn(() => Promise.resolve());
  const request = vi.fn(() => Promise.resolve({ release }));
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
  await startWorkout();
  const { unmount } = renderWorkout();
  await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
  await screen.findByRole('button', { name: 'Terminar' });
  unmount();
  await waitFor(() => expect(release).toHaveBeenCalled());
  delete (navigator as { wakeLock?: unknown }).wakeLock;
});

test('la primera vez da un consejo corto en la página (no un modal) que se cierra', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 1 }]);
  await startWorkout(routineId);
  const { user } = renderWorkout();
  const tip = await screen.findByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' });
  expect(tip).toHaveTextContent('Escribe el peso y las repeticiones');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(within(tip).getByRole('button', { name: 'Entendido' }));
  await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  expect(screen.getByRole('region', { name: 'Press de banca' })).toBeInTheDocument(); // el entreno sigue igual
});
