import { screen } from '@testing-library/react';
import { ExerciseList } from './ExerciseList';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const renderList = () => renderAt('/progress', { '/progress': <ExerciseList /> });

test('lista los ejercicios entrenados, el más reciente primero, busca y enlaza a su progreso', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await createFinishedWorkout({
    startedAt: at(2026, 12, 1),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  const { user } = renderList();
  const links = await screen.findAllByRole('link');
  expect(links.map((l) => l.textContent)).toEqual([expect.stringContaining('Press de banca'), expect.stringContaining('Sentadilla')]);
  expect(links[0]).toHaveTextContent('2 series de trabajo'); // el calentamiento no cuenta
  expect(screen.getByText(/las completadas que no son de calentamiento/)).toBeInTheDocument();
  await user.type(screen.getByRole('searchbox', { name: 'Buscar ejercicio' }), 'sentad');
  expect(screen.getAllByRole('link')).toHaveLength(1);
  await user.click(screen.getByRole('link', { name: /Sentadilla/ }));
  expect(screen.getByTestId('location')).toHaveTextContent('/progress/exercise/sentadilla');
});

test('una búsqueda sin coincidencias explica qué probar', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  const { user } = renderList();
  await user.type(await screen.findByRole('searchbox', { name: 'Buscar ejercicio' }), 'zzz');
  expect(screen.getByRole('heading', { name: 'Sin resultados' })).toBeInTheDocument();
  expect(screen.getByText(/Prueba con otra palabra/)).toBeInTheDocument();
});

test('sin series de trabajo: explica cómo conseguir datos', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 40, reps: 10, type: 'warmup' }] });
  renderList();
  expect(await screen.findByRole('heading', { name: 'Aún no hay ejercicios con datos' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});
