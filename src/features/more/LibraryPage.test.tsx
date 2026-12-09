import { screen, waitFor, within } from '@testing-library/react';
import { LibraryPage } from './LibraryPage';
import { db } from '../../db/db';
import { SEED_EXERCISES } from '../../db/exercises-seed';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderLibrary = () => renderAt('/more/library', { '/more/library': <LibraryPage /> });

test('lista los ejercicios y busca', async () => {
  const { user } = renderLibrary();
  expect(await screen.findByText(`${SEED_EXERCISES.length} ejercicios`)).toBeInTheDocument();
  await user.type(screen.getByLabelText('Buscar ejercicio'), 'curl');
  expect(screen.getByRole('button', { name: 'Curl con barra' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument();
});

test('crea un ejercicio propio', async () => {
  const { user } = renderLibrary();
  await user.click(await screen.findByRole('button', { name: '+ Nuevo' }));
  const dialog = screen.getByRole('dialog', { name: 'Nuevo ejercicio' });
  await user.type(within(dialog).getByLabelText('Nombre'), 'Press landmine');
  await user.selectOptions(within(dialog).getByLabelText('Músculo principal'), 'hombros');
  await user.selectOptions(within(dialog).getByLabelText('Equipo'), 'barra');
  await user.click(within(dialog).getByRole('checkbox', { name: 'Tríceps' }));
  await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('button', { name: 'Press landmine' })).toBeInTheDocument();
  const saved = (await db.exercises.toArray()).find((e) => e.name === 'Press landmine');
  expect(saved).toMatchObject({ primaryMuscle: 'hombros', secondaryMuscles: ['triceps'], isCustom: true });
});

test('un nombre vacío muestra el error', async () => {
  const { user } = renderLibrary();
  await user.click(await screen.findByRole('button', { name: '+ Nuevo' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('El nombre no puede estar vacío');
});

test('archivar oculta el ejercicio y "Mostrar archivados" lo enseña', async () => {
  const { user } = renderLibrary();
  await user.click(await screen.findByRole('button', { name: 'Sentadilla' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archivar' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument());
  await user.click(screen.getByLabelText('Mostrar archivados'));
  expect(await screen.findByRole('button', { name: 'Sentadilla (archivado)' })).toBeInTheDocument();
});

test('la ficha de un ejercicio enlaza a su progreso', async () => {
  const { user } = renderLibrary();
  await user.type(await screen.findByLabelText('Buscar ejercicio'), 'press de banca');
  await user.click(screen.getByRole('button', { name: 'Press de banca' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Press de banca' })).getByRole('link', { name: 'Ver progreso' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/progress/exercise/press-banca');
});
