import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { WeightView } from './WeightView';
import { getBodyLogs, logWeight } from '../../db/body';
import { updateSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9); // miércoles 9 de diciembre de 2026, 09:00

beforeEach(async () => {
  await resetAndSeed();
  // Solo se finge Date: los temporizadores reales siguen funcionando para Dexie y user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

const renderWeight = () => renderAt('/body', { '/body': <WeightView /> });

test('sin registros explica qué hacer y guarda el primer peso', async () => {
  const { user } = renderWeight();
  expect(await screen.findByRole('heading', { name: 'Aún no has registrado tu peso' })).toBeInTheDocument();
  const input = screen.getByLabelText('Peso (kg)');
  expect(input).toHaveValue('');
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-12-09');
  await user.type(input, '80,5');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Peso del mié, 9 dic guardado: 80,5 kg.');
  expect(await screen.findByLabelText('Último peso: 80,5 kg')).toBeInTheDocument();
  expect(screen.getByLabelText('Cambio en 30 días: aún sin datos')).toHaveTextContent('—');
  expect((await getBodyLogs()).map((l) => [l.date, l.weightKg])).toEqual([[at(2026, 12, 9), 80.5]]);
});

test('viene relleno con el último peso: repetirlo es un toque y ± ajusta de 0,1 en 0,1', async () => {
  await logWeight('2026-12-08', 80.4, NOW);
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (kg)');
  expect(input).toHaveValue('80,4');
  // al tocar el campo se selecciona el valor: escribir lo sustituye
  await user.click(input);
  expect([(input as HTMLInputElement).selectionStart, (input as HTMLInputElement).selectionEnd]).toEqual([0, 4]);
  await user.click(screen.getByRole('button', { name: 'Sumar 0,1 kg' }));
  await user.click(screen.getByRole('button', { name: 'Sumar 0,1 kg' }));
  await user.click(screen.getByRole('button', { name: 'Restar 0,1 kg' }));
  expect(input).toHaveValue('80,5');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  await waitFor(async () => expect((await getBodyLogs()).map((l) => l.weightKg)).toEqual([80.4, 80.5]));
});

test('sin peso escrito, − y + están desactivados', async () => {
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (kg)');
  expect(screen.getByRole('button', { name: 'Sumar 0,1 kg' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Restar 0,1 kg' })).toBeDisabled();
  await user.type(input, '80');
  expect(screen.getByRole('button', { name: 'Sumar 0,1 kg' })).toBeEnabled();
});

test('si la app se queda abierta de un día para otro, al volver la fecha es la de hoy', async () => {
  const { user } = renderWeight();
  const date = await screen.findByLabelText('Fecha');
  expect(date).toHaveValue('2026-12-09');
  // a la mañana siguiente la PWA vuelve a primer plano
  vi.setSystemTime(at(2026, 12, 10, 8));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(date).toHaveValue('2026-12-10');
  expect(date).toHaveAttribute('max', '2026-12-10');
  await user.type(screen.getByLabelText('Peso (kg)'), '80');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Peso del jue, 10 dic guardado: 80 kg.');
  expect((await getBodyLogs()).map((l) => l.date)).toEqual([at(2026, 12, 10)]);
});

test('muestra último peso, media de 7 días, cambio en 30 días y la gráfica', async () => {
  await logWeight('2026-11-01', 83, NOW);
  await logWeight('2026-11-08', 82.4, NOW);
  await logWeight('2026-12-03', 81, NOW);
  await logWeight('2026-12-08', 80, NOW);
  renderWeight();
  expect(await screen.findByLabelText('Último peso: 80 kg')).toBeInTheDocument();
  expect(screen.getByLabelText('Media de 7 días: 80,5 kg')).toBeInTheDocument(); // 3 y 8 de diciembre
  expect(screen.getByLabelText('Cambio en 30 días: −2,4 kg')).toBeInTheDocument(); // frente al 8 de noviembre
  expect(screen.getByText('Frente a tu peso del dom, 8 nov 2026 (82,4 kg).')).toBeInTheDocument();
  expect(screen.getByText(/La línea es tu media de los últimos 7 días/)).toBeInTheDocument();
  // la gráfica se carga aparte (Recharts no va en el bundle principal)
  const figure = await screen.findByRole('figure', { name: 'Peso corporal' }, { timeout: 5000 });
  expect(within(figure).getByText('Último: 80 kg · −3 kg en el periodo')).toBeInTheDocument();
  const table = within(figure).getByRole('table', { name: 'Peso corporal' });
  expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Fecha', 'Peso', 'Media 7 días']);
  expect(within(table).getAllByRole('row')).toHaveLength(5);
});

test('sin pesajes recientes no enseña la media, y una referencia muy antigua se titula con su fecha', async () => {
  await logWeight('2026-10-01', 85, NOW);
  await logWeight('2026-11-20', 81, NOW);
  renderWeight();
  expect(await screen.findByLabelText('Último peso: 81 kg')).toBeInTheDocument();
  expect(screen.getByLabelText('Media de 7 días: sin pesajes en la última semana')).toHaveTextContent('—');
  expect(screen.getByLabelText('Cambio desde el 1 oct: −4 kg')).toBeInTheDocument();
  expect(screen.getByText('Desde el 1 oct')).toBeInTheDocument(); // el título de la cifra, en vez de «En 30 días»
});

test('el periodo filtra la gráfica y la lista de registros', async () => {
  await logWeight('2026-08-01', 85, NOW);
  await logWeight('2026-12-08', 80, NOW);
  const { user } = renderWeight();
  const list = await screen.findByRole('region', { name: 'Registros del periodo' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(1); // 3M por defecto: agosto queda fuera
  await user.click(screen.getByRole('radio', { name: 'Todo' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(2);
});

test('la lista enseña los 10 registros más recientes y el resto bajo demanda', async () => {
  for (let d = 1; d <= 12; d++) await logWeight(`2026-11-${String(d).padStart(2, '0')}`, 80 + d / 10, NOW);
  const { user } = renderWeight();
  const list = await screen.findByRole('region', { name: 'Registros del periodo' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(10);
  expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('81,2 kg'); // el más reciente primero
  await user.click(within(list).getByRole('button', { name: 'Ver los 12 registros' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(12);
  expect(within(list).queryByRole('button', { name: /^Ver los/ })).toBeNull();
});

test('rechaza un peso no válido sin guardar', async () => {
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (kg)');
  await user.type(input, '5');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe tu peso en kg, por ejemplo 72,5.');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(await getBodyLogs()).toEqual([]);
});

test('en libras muestra y lee lb pero guarda kg', async () => {
  await updateSettings({ unit: 'lb' });
  await logWeight('2026-12-08', 80, NOW);
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (lb)');
  await waitFor(() => expect(input).toHaveValue('176,4'));
  await user.clear(input);
  await user.type(input, '175');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Peso del mié, 9 dic guardado: 175 lb.');
  const today = (await getBodyLogs()).find((l) => l.date === at(2026, 12, 9));
  expect(today?.weightKg).toBeCloseTo(79.38, 2);
});

test('borra un registro tras confirmar', async () => {
  await logWeight('2026-12-07', 80.2, NOW);
  await logWeight('2026-12-08', 80, NOW);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWeight();
  await user.click(await screen.findByRole('button', { name: 'Borrar el peso del lun, 7 dic 2026' }));
  expect(window.confirm).toHaveBeenCalledWith('¿Borrar el peso del lun, 7 dic 2026?');
  await waitFor(async () => expect((await getBodyLogs()).map((l) => l.weightKg)).toEqual([80]));
  expect(screen.queryByRole('button', { name: 'Borrar el peso del lun, 7 dic 2026' })).toBeNull();
});

test('al elegir un día pasado con peso, el campo enseña el de ese día y no el último', async () => {
  await logWeight('2026-12-05', 79.2, NOW);
  await logWeight('2026-12-08', 80.4, NOW);
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (kg)');
  expect(input).toHaveValue('80,4');
  fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-12-05' } });
  expect(input).toHaveValue('79,2');
  // un día sin peso conserva lo que hay escrito
  fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-12-06' } });
  expect(input).toHaveValue('79,2');
  fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-12-05' } });
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  await waitFor(async () => expect((await getBodyLogs()).map((l) => l.weightKg)).toEqual([79.2, 80.4]));
});
