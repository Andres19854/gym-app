import { screen, within } from '@testing-library/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarView } from './CalendarView';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

beforeEach(async () => {
  await resetAndSeed();
  // Solo se finge Date: los temporizadores reales siguen funcionando para Dexie y user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 12)); // miércoles
});
afterEach(() => vi.useRealTimers());

const renderCalendar = () => renderAt('/progress', { '/progress': <CalendarView /> });
const bench = [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }];

test('marca los días entrenados del mes y muestra la racha actual y la máxima', async () => {
  // racha antigua de 3 semanas (septiembre), hueco, y racha actual de 2: domingo 6 dic a las 23:30 y lunes 7 a las 00:30
  for (const d of [7, 14, 21]) await createFinishedWorkout({ startedAt: at(2026, 9, d), sets: bench });
  const sunday = await createFinishedWorkout({ startedAt: at(2026, 12, 6, 23, 30), sets: bench });
  await createFinishedWorkout({ startedAt: at(2026, 12, 7, 0, 30), sets: bench });
  const { user } = renderCalendar();

  expect(await screen.findByLabelText('Racha actual')).toHaveTextContent('2');
  expect(screen.getByLabelText('Racha máxima')).toHaveTextContent('3');
  expect(screen.getByLabelText('Días entrenados en el mes')).toHaveTextContent('2');
  expect(screen.getByText(/semanas seguidas \(de lunes a domingo\)/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'diciembre de 2026' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'domingo, 6 de diciembre: entrenado' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'lunes, 7 de diciembre: entrenado' })).toBeInTheDocument();
  expect(screen.getByText('9')).toHaveAttribute('aria-current', 'date');
  expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();

  await user.click(screen.getByRole('link', { name: 'domingo, 6 de diciembre: entrenado' }));
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${sunday}`);
});

test('un día con varios entrenos abre una lista para elegir', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 12, 1, 8), sets: bench });
  const evening = await createFinishedWorkout({ startedAt: at(2026, 12, 1, 19), sets: bench });
  const { user } = renderCalendar();
  await user.click(await screen.findByRole('button', { name: 'martes, 1 de diciembre: 2 entrenos' }));
  const dialog = screen.getByRole('dialog', { name: 'Entrenos del martes, 1 de diciembre' });
  const links = within(dialog).getAllByRole('link');
  expect(links.map((l) => l.textContent)).toEqual(['Entreno de prueba08:00', 'Entreno de prueba19:00']);
  await user.click(links[1]);
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${evening}`);
});

test('navega a meses anteriores', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 20), sets: [] });
  const { user } = renderCalendar();
  await user.click(await screen.findByRole('button', { name: 'Mes anterior' }));
  expect(screen.getByRole('heading', { name: 'noviembre de 2026' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'viernes, 20 de noviembre: entrenado' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeEnabled();
});

test('sin entrenos explica qué se marcará', async () => {
  renderCalendar();
  expect(await screen.findByText('Los días en los que termines un entreno aparecerán marcados en el calendario.')).toBeInTheDocument();
  expect(screen.getByLabelText('Racha actual')).toHaveTextContent('0');
});

function WorkoutStub() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>Volver</button>;
}

function CalendarWithLocation() {
  const location = useLocation();
  return (
    <>
      <CalendarView />
      <p data-testid="search">{location.search}</p>
    </>
  );
}

const renderRoutes = (path: string) =>
  renderAt(path, { '/progress': <CalendarWithLocation />, '/progress/workout/:id': <WorkoutStub /> });

test('el mes se guarda en la URL y se conserva al abrir un día y volver', async () => {
  const id = await createFinishedWorkout({ startedAt: at(2026, 11, 20), sets: [] });
  const { user } = renderRoutes('/progress?vista=calendario');
  await user.click(await screen.findByRole('button', { name: 'Mes anterior' }));
  expect(screen.getByTestId('search')).toHaveTextContent('?vista=calendario&mes=2026-11');
  await user.click(screen.getByRole('link', { name: 'viernes, 20 de noviembre: entrenado' }));
  expect(screen.getByRole('button', { name: 'Volver' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(await screen.findByRole('heading', { name: 'noviembre de 2026' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'viernes, 20 de noviembre: entrenado' })).toHaveAttribute('href', `/progress/workout/${id}`);
});

test('un mes de la URL no válido o posterior al actual muestra el mes actual', async () => {
  for (const mes of ['2027-03', '2026-13', 'abc']) {
    const { unmount } = renderRoutes(`/progress?vista=calendario&mes=${mes}`);
    expect(await screen.findByRole('heading', { name: 'diciembre de 2026' })).toBeInTheDocument();
    unmount();
  }
});

test('volver al mes actual quita el mes de la URL', async () => {
  const { user } = renderRoutes('/progress?vista=calendario&mes=2026-11');
  await user.click(await screen.findByRole('button', { name: 'Mes siguiente' }));
  expect(screen.getByRole('heading', { name: 'diciembre de 2026' })).toBeInTheDocument();
  expect(screen.getByTestId('search')).toHaveTextContent(/^\?vista=calendario$/);
});

test('la etiqueta de días entrenados nombra el mes que se ve', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 20), sets: [] });
  await createFinishedWorkout({ startedAt: at(2026, 11, 21), sets: [] });
  const { user } = renderCalendar();
  expect(await screen.findByText('días este mes')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Mes anterior' }));
  expect(screen.getByLabelText('Días entrenados en el mes')).toHaveTextContent('2');
  expect(screen.getByText('días en noviembre de 2026')).toBeInTheDocument();
  expect(screen.queryByText('días este mes')).toBeNull();
});

test('la hoja del día se actualiza con los datos en vivo', async () => {
  const first = await createFinishedWorkout({ startedAt: at(2026, 12, 1, 8), sets: bench });
  await createFinishedWorkout({ startedAt: at(2026, 12, 1, 19), sets: bench });
  const { user } = renderCalendar();
  await user.click(await screen.findByRole('button', { name: 'martes, 1 de diciembre: 2 entrenos' }));
  const dialog = screen.getByRole('dialog', { name: 'Entrenos del martes, 1 de diciembre' });
  expect(within(dialog).getAllByRole('link')).toHaveLength(2);
  await db.workouts.update(first, { name: 'Renombrado' });
  expect(await within(dialog).findByText('Renombrado')).toBeInTheDocument();
});

test('la explicación de la racha enlaza a su entrada de Ayuda', async () => {
  renderCalendar();
  expect(await screen.findByRole('link', { name: 'Más en Ayuda' })).toHaveAttribute('href', '/more/help#racha');
});
