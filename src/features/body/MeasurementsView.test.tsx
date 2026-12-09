import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MeasurementsView } from './MeasurementsView';
import { getBodyLogs, logWeight, saveMeasurements } from '../../db/body';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9);

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

const renderMeasurements = () => renderAt('/body', { '/body': <MeasurementsView /> });

test('sin medidas explica por dónde empezar y guarda las del día sin tocar el peso', async () => {
  await logWeight('2026-12-09', 80, NOW);
  const { user } = renderMeasurements();
  expect(await screen.findByRole('heading', { name: 'Aún no hay medidas' })).toBeInTheDocument();
  expect(screen.getByText(/El % de grasa es la parte de tu peso que es grasa/)).toBeInTheDocument();
  await user.type(screen.getByLabelText('Cintura (cm)'), '82,5');
  await user.type(screen.getByLabelText('% de grasa'), '18');
  await user.click(screen.getByRole('button', { name: 'Guardar medidas' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Medidas del mié, 9 dic guardadas.');
  expect(await getBodyLogs()).toEqual([expect.objectContaining({ date: at(2026, 12, 9), weightKg: 80, bodyFatPct: 18, measurements: { cintura: 82.5 } })]);
  // aparecen la gráfica (cargada aparte) y el registro del día
  expect(await screen.findByRole('figure', { name: 'Cintura' }, { timeout: 5000 })).toHaveTextContent('Último: 82,5 cm · primer registro');
  expect(screen.getByRole('button', { name: 'Editar las medidas del mié, 9 dic 2026' })).toHaveTextContent('Cintura 82,5 cm · % de grasa 18 %');
});

test('marca los campos no válidos y no guarda', async () => {
  const { user } = renderMeasurements();
  await user.type(await screen.findByLabelText('Cintura (cm)'), 'mucho');
  await user.type(screen.getByLabelText('% de grasa'), '90');
  await user.click(screen.getByRole('button', { name: 'Guardar medidas' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Revisa: Cintura, % de grasa.');
  expect(screen.getByLabelText('Cintura (cm)')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Brazo (cm)')).toHaveAttribute('aria-invalid', 'false');
  expect(await getBodyLogs()).toEqual([]);
});

test('al cambiar de fecha carga las medidas de ese día y se pueden corregir', async () => {
  await saveMeasurements('2026-11-08', { measurements: { cintura: 84, brazo: 35 } }, NOW);
  const { user } = renderMeasurements();
  expect(await screen.findByLabelText('Cintura (cm)')).toHaveValue('');
  fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-11-08' } });
  expect(screen.getByLabelText('Cintura (cm)')).toHaveValue('84');
  expect(screen.getByLabelText('Brazo (cm)')).toHaveValue('35');
  await user.clear(screen.getByLabelText('Brazo (cm)'));
  await user.click(screen.getByRole('button', { name: 'Guardar medidas' }));
  await waitFor(async () => expect((await getBodyLogs())[0].measurements).toEqual({ cintura: 84 }));
});

test('si la app se queda abierta de un día para otro, al volver el formulario es el de hoy', async () => {
  await saveMeasurements('2026-12-09', { measurements: { cintura: 84 } }, NOW);
  renderMeasurements();
  expect(await screen.findByLabelText('Cintura (cm)')).toHaveValue('84');
  vi.setSystemTime(at(2026, 12, 10, 8));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-12-10');
  expect(screen.getByLabelText('Fecha')).toHaveAttribute('max', '2026-12-10');
  expect(screen.getByLabelText('Cintura (cm)')).toHaveValue(''); // el día nuevo aún no tiene medidas
});

test('tocar un registro lo abre en el formulario', async () => {
  await saveMeasurements('2026-11-08', { measurements: { cintura: 84 } }, NOW);
  const { user } = renderMeasurements();
  await user.click(await screen.findByRole('button', { name: 'Editar las medidas del dom, 8 nov 2026' }));
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-11-08');
  expect(screen.getByLabelText('Cintura (cm)')).toHaveValue('84');
});

test('elige qué medida dibujar entre las que tienen datos', async () => {
  await saveMeasurements('2026-11-08', { measurements: { cintura: 84, brazo: 35 } }, NOW);
  await saveMeasurements('2026-12-08', { measurements: { cintura: 82, brazo: 35.5 } }, NOW);
  const { user } = renderMeasurements();
  const select = await screen.findByLabelText('Medida');
  expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Cintura', 'Brazo']);
  expect(await screen.findByRole('figure', { name: 'Cintura' }, { timeout: 5000 })).toHaveTextContent('Último: 82 cm · −2 cm desde el 8 nov');
  await user.selectOptions(select, 'Brazo');
  expect(await screen.findByRole('figure', { name: 'Brazo' }, { timeout: 5000 })).toHaveTextContent('Último: 35,5 cm · +0,5 cm desde el 8 nov');
});

test('guardar el formulario vacío en un día sin medidas no dice que se guardó', async () => {
  const { user } = renderMeasurements();
  await screen.findByRole('heading', { name: 'Aún no hay medidas' });
  await user.click(screen.getByRole('button', { name: 'Guardar medidas' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe al menos una medida.');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(await getBodyLogs()).toEqual([]);
});
