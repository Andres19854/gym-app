import { screen, within } from '@testing-library/react';
import { RoutineEditorPage } from './RoutineEditorPage';
import { db } from '../../db/db';
import { createRoutine } from '../../db/routines';
import { resetAndSeed } from '../../test/db';
import { createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderEditor = (id: string) => renderAt(`/routines/${id}`, { '/routines/:id': <RoutineEditorPage /> });

async function pick(user: ReturnType<typeof renderEditor>['user'], query: string, name: string) {
  await user.click(screen.getByRole('button', { name: '+ Añadir ejercicio' }));
  await user.type(screen.getByLabelText('Buscar ejercicio'), query);
  await user.click(await screen.findByRole('button', { name }));
}

test('edita el nombre, añade ejercicios, los configura y guarda', async () => {
  const id = await createRoutine();
  const { user } = renderEditor(id);
  const name = await screen.findByLabelText('Nombre');
  await user.clear(name);
  await user.type(name, 'Pierna');

  await pick(user, 'sentadilla', 'Sentadilla');
  const squat = screen.getByRole('region', { name: 'Sentadilla' });
  const series = within(squat).getByLabelText('Series');
  await user.clear(series);
  await user.type(series, '4');
  await user.tab();

  await pick(user, 'prensa', 'Prensa de piernas');
  await user.click(within(squat).getByRole('button', { name: 'Superserie con el siguiente' }));
  expect(within(squat).getByRole('button', { name: 'Separar del siguiente' })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/routines');
  const saved = await db.routines.get(id);
  expect(saved?.name).toBe('Pierna');
  expect(saved?.exercises.map((e) => [e.exerciseId, e.sets])).toEqual([['sentadilla', 4], ['prensa', 3]]);
  expect(saved?.exercises[0].supersetGroup).toEqual(expect.any(String));
  expect(saved?.exercises[1].supersetGroup).toBe(saved?.exercises[0].supersetGroup);
});

test('mueve y quita ejercicios', async () => {
  const id = await createRoutineWith('Pierna', [{ exerciseId: 'sentadilla' }, { exerciseId: 'prensa' }]);
  const { user } = renderEditor(id);
  await user.click(await screen.findByRole('button', { name: 'Bajar Sentadilla' }));
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Prensa de piernas', 'Sentadilla']);
  await user.click(screen.getByRole('button', { name: 'Quitar Prensa de piernas' }));
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  await screen.findByTestId('location');
  expect((await db.routines.get(id))?.exercises.map((e) => e.exerciseId)).toEqual(['sentadilla']);
});

test('muestra los errores de validación', async () => {
  const id = await createRoutine();
  const { user } = renderEditor(id);
  await user.clear(await screen.findByLabelText('Nombre'));
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Ponle un nombre a la rutina');
});

test('rutina inexistente', async () => {
  renderEditor('no-existe');
  expect(await screen.findByText(/Rutina no encontrada/)).toBeInTheDocument();
});
