import { screen, waitFor } from '@testing-library/react';
import { SettingsPage } from './SettingsPage';
import { db } from '../../db/db';
import { getSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderSettings = () => renderAt('/more/settings', { '/more/settings': <SettingsPage /> });

test('cambia la unidad, el descanso y la vibración', async () => {
  const { user } = renderSettings();
  await user.selectOptions(await screen.findByLabelText('Unidad de peso'), 'lb');
  await waitFor(async () => expect((await getSettings()).unit).toBe('lb'));

  const rest = screen.getByLabelText('Descanso por defecto (s)');
  await user.clear(rest);
  await user.type(rest, '120');
  await user.tab();
  await waitFor(async () => expect((await getSettings()).defaultRestSec).toBe(120));

  await user.click(screen.getByLabelText('Vibrar al terminar el descanso'));
  await waitFor(async () => expect((await getSettings()).vibration).toBe(false));
});

test('guarda los discos ordenados y sin repetir, y rechaza valores no válidos', async () => {
  const { user } = renderSettings();
  const plates = await screen.findByLabelText('Discos disponibles (kg)');
  expect(plates).toHaveValue('25 20 15 10 5 2,5 1,25');
  await user.clear(plates);
  await user.type(plates, '10 20 1,25 20');
  await user.tab();
  await waitFor(async () => expect((await getSettings()).availablePlatesKg).toEqual([20, 10, 1.25]));

  await user.clear(plates);
  await user.type(plates, '10 abc');
  await user.tab();
  expect(await screen.findByRole('alert')).toHaveTextContent('Escribe los discos separados por espacios');
  expect((await getSettings()).availablePlatesKg).toEqual([20, 10, 1.25]);
});

test('muestra un error si no se puede guardar un ajuste', async () => {
  const { user } = renderSettings();
  const select = await screen.findByLabelText('Unidad de peso');
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('Sin espacio')); // updateSettings escribe en una transacción
  await user.selectOptions(select, 'lb');
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin espacio');
});

test('«Primeros pasos»: volver a ver la bienvenida y restablecer los consejos', async () => {
  await db.settings.update('settings', { onboardingDone: true, tipsDismissed: ['workout', 'summary'] });
  const { user } = renderSettings();
  expect(await screen.findByRole('link', { name: 'Ver la bienvenida de nuevo' })).toHaveAttribute('href', '/welcome');
  await user.click(screen.getByRole('button', { name: 'Volver a mostrar los consejos' }));
  expect(await screen.findByRole('status')).toHaveTextContent('los consejos volverán a salir');
  expect((await getSettings()).tipsDismissed).toEqual([]);
  expect((await getSettings()).onboardingDone).toBe(true); // la bienvenida no vuelve a salir sola
});
