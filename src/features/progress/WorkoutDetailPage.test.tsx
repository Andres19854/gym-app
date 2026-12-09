import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { WorkoutDetailPage } from './WorkoutDetailPage';
import { db } from '../../db/db';
import { getWorkoutSets, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

beforeEach(async () => {
  await resetAndSeed();
  // «Hoy» es el jueves 12 de noviembre de 2026 a las 9:00 (solo se finge Date).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 11, 12, 9));
});
afterEach(() => vi.useRealTimers());

const benchSets = async (id: string) => (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'press-banca');
const renderDetail = (id: string) => renderAt(`/progress/workout/${id}`, { '/progress/workout/:id': <WorkoutDetailPage /> });

const seed = () =>
  createFinishedWorkout({
    startedAt: at(2026, 11, 10, 18),
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'sentadilla', weightKg: 100, reps: 5 },
    ],
  });

async function openDateSheet(user: ReturnType<typeof renderDetail>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Cambiar fecha' }));
  return screen.getByRole('dialog', { name: 'Cambiar fecha' });
}

test('muestra el entreno y edita una serie pasada', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  expect(await screen.findByRole('heading', { level: 1, name: 'Entreno de prueba' })).toBeInTheDocument();
  expect(screen.getByText('mar, 10 nov 2026 · 18:00')).toBeInTheDocument();
  expect(screen.getByLabelText('Volumen total')).toHaveTextContent('1460 kg');
  const bench = screen.getByRole('region', { name: 'Press de banca' });
  expect(within(bench).getAllByTestId('past-set-row')).toHaveLength(2);
  expect(within(bench).getByRole('link', { name: 'Press de banca' })).toHaveAttribute('href', '/progress/exercise/press-banca');

  const reps = within(bench).getByLabelText('Reps serie 2');
  await user.clear(reps);
  await user.type(reps, '10{Enter}');
  await waitFor(async () => expect((await benchSets(id)).map((s) => s.reps)).toEqual([8, 10]));
  await waitFor(() => expect(screen.getByLabelText('Volumen total')).toHaveTextContent('1580 kg'));

  await user.click(within(bench).getByRole('button', { name: 'Tipo de la serie 1: Normal' }));
  await waitFor(async () => expect((await benchSets(id)).map((s) => s.type)).toEqual(['warmup', 'normal']));
  expect(await within(bench).findByRole('button', { name: 'Tipo de la serie 1: Calentamiento' })).toBeInTheDocument();
});

test('un valor no válido no se guarda y queda marcado', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const weight = within(await screen.findByRole('region', { name: 'Sentadilla' })).getByLabelText('Peso serie 1');
  await user.clear(weight);
  await user.type(weight, 'abc{Enter}');
  expect(weight).toHaveAttribute('aria-invalid', 'true');
  expect((await getWorkoutSets(id)).find((s) => s.exerciseId === 'sentadilla')?.weightKg).toBe(100);
});

test('añade y borra series', async () => {
  const id = await seed();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderDetail(id);
  const squat = await screen.findByRole('region', { name: 'Sentadilla' });
  await user.click(within(squat).getByRole('button', { name: 'Añadir serie a Sentadilla' }));
  await waitFor(() => expect(within(squat).getAllByTestId('past-set-row')).toHaveLength(2));
  await user.click(within(squat).getByRole('button', { name: 'Borrar serie 1' }));
  await waitFor(() => expect(within(squat).getAllByTestId('past-set-row')).toHaveLength(1));
  expect(window.confirm).toHaveBeenCalledWith('¿Borrar la serie 1 de Sentadilla?');
});

test('cambia la fecha a un día pasado conservando la hora', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const dialog = await openDateSheet(user);
  expect(within(dialog).getByLabelText('Fecha')).toHaveAttribute('max', '2026-11-12');
  fireEvent.change(within(dialog).getByLabelText('Fecha'), { target: { value: '2026-11-03' } });
  await user.click(within(dialog).getByRole('button', { name: 'Guardar fecha' }));
  expect(await screen.findByText('mar, 3 nov 2026 · 18:00')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2026, 11, 3, 18));
});

test('elegir hoy adelanta el inicio para que el entreno termine como mucho ahora', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const dialog = await openDateSheet(user);
  fireEvent.change(within(dialog).getByLabelText('Fecha'), { target: { value: '2026-11-12' } });
  await user.click(within(dialog).getByRole('button', { name: 'Guardar fecha' }));
  expect(await screen.findByText('jue, 12 nov 2026 · 08:00')).toBeInTheDocument();
  const w = await db.workouts.get(id);
  expect(w).toMatchObject({ startedAt: at(2026, 11, 12, 8), endedAt: at(2026, 11, 12, 9) });
});

test('los errores al cambiar la fecha se muestran en la hoja', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const dialog = await openDateSheet(user);
  const date = within(dialog).getByLabelText('Fecha');
  const save = within(dialog).getByRole('button', { name: 'Guardar fecha' });
  fireEvent.change(date, { target: { value: '' } });
  await user.click(save);
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Elige una fecha válida');
  fireEvent.change(date, { target: { value: '2026-11-13' } });
  await user.click(save);
  expect(within(dialog).getByRole('alert')).toHaveTextContent('La fecha no puede ser futura');
  fireEvent.change(date, { target: { value: '2026-11-03' } });
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('No se pudo guardar'));
  await user.click(save);
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('No se pudo guardar');
  expect(save).toBeEnabled();
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2026, 11, 10, 18));
});

test('borra el entreno tras confirmar y vuelve atrás (al historial si se entró directamente)', async () => {
  const id = await seed();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const { user } = renderDetail(id);
  await user.click(await screen.findByRole('button', { name: 'Borrar entreno' }));
  expect(await db.workouts.get(id)).toBeDefined();
  await user.click(screen.getByRole('button', { name: 'Borrar entreno' }));
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/progress?vista=historial'));
  expect(confirm).toHaveBeenCalledWith('¿Borrar este entreno? Se borrarán todas sus series.');
  expect(await db.workouts.get(id)).toBeUndefined();
  expect(await db.sets.where('workoutId').equals(id).count()).toBe(0);
});

test('al borrar no se ve «Entreno no encontrado» mientras se vuelve atrás', async () => {
  const id = await seed();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderDetail(id);
  const button = await screen.findByRole('button', { name: 'Borrar entreno' });
  // el borrado tarda en resolverse: la consulta en vivo se relanza antes de que se vuelva atrás
  const original = db.transaction.bind(db) as (...args: unknown[]) => Promise<unknown>;
  vi.spyOn(db, 'transaction').mockImplementation((async (...args: unknown[]) => {
    const result = await original(...args);
    await new Promise((r) => setTimeout(r, 100));
    return result;
  }) as never);
  let flashed = false;
  const observer = new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n.textContent?.includes('Entreno no encontrado')) flashed = true;
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  await user.click(button);
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/progress?vista=historial'));
  // deja correr la consulta en vivo que se relanza tras el borrado
  await new Promise((r) => setTimeout(r, 50));
  observer.disconnect();
  expect(flashed).toBe(false);
});

test('entreno inexistente o en curso', async () => {
  const { unmount } = renderDetail('no-existe');
  expect(await screen.findByRole('heading', { name: 'Entreno no encontrado' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver el historial' })).toHaveAttribute('href', '/progress?vista=historial');
  unmount();
  const active = await startWorkout();
  renderDetail(active);
  expect(await screen.findByRole('heading', { name: 'Entreno en curso' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir al entreno' })).toHaveAttribute('href', '/workout');
});
