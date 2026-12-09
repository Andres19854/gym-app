import { screen, waitFor, within } from '@testing-library/react';
import { WelcomePage } from './WelcomePage';
import { db } from '../../db/db';
import { getSettings } from '../../db/settings';
import { getActiveWorkout, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderWelcome = () => renderAt('/welcome', { '/welcome': <WelcomePage /> });

test('tres pasos: el ciclo y la unidad, las pestañas y cómo empezar', async () => {
  const { user } = renderWelcome();
  expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toHaveFocus();
  expect(screen.getByText('Rutina')).toBeInTheDocument();
  expect(screen.getByText('Entrena')).toBeInTheDocument();
  expect(screen.getByText('Progresa')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Atrás/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  expect(screen.getByText('Paso 2 de 3')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Las 5 pestañas' })).toHaveFocus();
  const tabs = screen.getAllByRole('listitem');
  expect(tabs.map((li) => within(li).getByText(/^(Entrenar|Rutinas|Progreso|Cuerpo|Más)$/).textContent)).toEqual([
    'Entrenar', 'Rutinas', 'Progreso', 'Cuerpo', 'Más',
  ]);

  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  expect(screen.getByRole('heading', { level: 1, name: '¿Cómo empiezas?' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Entreno libre' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Siguiente/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Atrás/ }));
  expect(screen.getByText('Paso 2 de 3')).toBeInTheDocument();
});

test('pregunta la unidad y la guarda al momento', async () => {
  const { user } = renderWelcome();
  expect(screen.getByRole('group', { name: 'Unidad de peso' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Libras (lb)' }));
  await waitFor(async () => expect((await getSettings()).unit).toBe('lb'));
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Libras (lb)' })).toBeChecked());
});

test('«Saltar» la cierra para siempre y va a Entrenar', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: 'Saltar' }));
  expect(await screen.findByTestId('location')).toHaveTextContent(/^\/$/);
  expect((await getSettings()).onboardingDone).toBe(true);
});

test('elegir una plantilla crea las rutinas y va a Entrenar', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' }));
  expect(await screen.findByTestId('location')).toHaveTextContent(/^\/$/);
  expect((await db.routines.orderBy('order').toArray()).map((r) => r.name)).toEqual(['Full body A', 'Full body B']);
  expect((await getSettings()).onboardingDone).toBe(true);
});

test('«Entreno libre» empieza un entreno vacío', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/workout');
  expect(await getActiveWorkout()).toMatchObject({ name: 'Entreno libre', exercises: [] });
  expect((await getSettings()).onboardingDone).toBe(true);
});

test('si ya hay un entreno en curso, «Entreno libre» lo continúa en vez de fallar', async () => {
  const id = await startWorkout();
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/workout');
  expect((await getActiveWorkout())?.id).toBe(id);
  expect(await db.workouts.count()).toBe(1);
});

test('quien viene de otro móvil puede ir directo a restaurar una copia', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: '¿Vienes de otro móvil? Restaurar una copia' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/more/backup');
  expect((await getSettings()).onboardingDone).toBe(true);
});

test('si no se puede guardar al elegir una plantilla, avisa y los botones siguen activos', async () => {
  vi.spyOn(db.settings, 'update').mockRejectedValue(new Error('Disco lleno'));
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' }));
  expect(await screen.findByText('Disco lleno')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Entreno libre' })).toBeEnabled();
});
