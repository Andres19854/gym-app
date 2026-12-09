import { screen, waitFor } from '@testing-library/react';
import { RoutinesPage } from './RoutinesPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderList = () => renderAt('/routines', { '/routines': <RoutinesPage /> });
const names = async () => (await db.routines.orderBy('order').toArray()).map((r) => r.name);

test('sin rutinas muestra la ayuda y "+ Nueva" abre el editor', async () => {
  const { user } = renderList();
  expect(await screen.findByText(/Aún no tienes rutinas/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '+ Nueva' }));
  expect((await screen.findByTestId('location')).textContent).toMatch(/^\/routines\/.+/);
  expect(await db.routines.count()).toBe(1);
});

test('lista, reordena, duplica y borra', async () => {
  await createRoutineWith('Empuje', [{ exerciseId: 'press-banca' }]);
  await createRoutineWith('Tirón', []);
  const { user } = renderList();
  expect(await screen.findByRole('heading', { name: 'Empuje' })).toBeInTheDocument();
  expect(screen.getByText('1 ejercicio')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Bajar Empuje' }));
  await waitFor(async () => expect(await names()).toEqual(['Tirón', 'Empuje']));

  await user.click(screen.getByRole('button', { name: 'Duplicar Tirón' }));
  expect(await screen.findByRole('heading', { name: 'Tirón (copia)' })).toBeInTheDocument();

  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await user.click(screen.getByRole('button', { name: 'Borrar Empuje' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Empuje' })).not.toBeInTheDocument());
  expect(await names()).toEqual(['Tirón', 'Tirón (copia)']);
});

test('muestra un error si falla una acción en vez de ignorarlo', async () => {
  await createRoutineWith('Empuje', []);
  await createRoutineWith('Tirón', []);
  const { user } = renderList();
  await screen.findByRole('heading', { name: 'Empuje' });
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('No se pudo mover'));
  await user.click(screen.getByRole('button', { name: 'Bajar Empuje' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo mover');
});

test('sin rutinas propone empezar desde una plantilla', async () => {
  const { user } = renderList();
  await user.click(await screen.findByRole('link', { name: 'Crear desde plantilla' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/routines/templates');
});

test('«Crear rutina vacía» abre el editor', async () => {
  const { user } = renderList();
  await user.click(await screen.findByRole('button', { name: 'Crear rutina vacía' }));
  expect((await screen.findByTestId('location')).textContent).toMatch(/^\/routines\/.+/);
});

test('con rutinas, «Crear desde plantilla» sigue a mano al final de la lista', async () => {
  await createRoutineWith('Empuje', []);
  renderList();
  await screen.findByRole('heading', { name: 'Empuje' });
  expect(screen.getByRole('link', { name: 'Crear desde plantilla' })).toHaveAttribute('href', '/routines/templates');
});
