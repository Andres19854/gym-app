import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tip } from './Tip';
import { db } from '../db/db';
import { dismissTip, resetTips } from '../db/onboarding';
import { getSettings } from '../db/settings';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

const renderTip = () =>
  render(
    <Tip id="workout" title="Cómo apuntar una serie">
      Toca la casilla al terminar.
    </Tip>,
  );

test('se muestra hasta que se pulsa «Entendido» y el cierre se guarda', async () => {
  const user = userEvent.setup();
  renderTip();
  const tip = await screen.findByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' });
  expect(tip).toHaveTextContent('Toca la casilla al terminar.');
  await user.click(screen.getByRole('button', { name: 'Entendido' }));
  await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  expect((await getSettings()).tipsDismissed).toEqual(['workout']);
});

test('un consejo ya cerrado no aparece, y vuelve tras restablecer los consejos', async () => {
  await dismissTip('workout');
  render(
    <>
      <Tip id="workout" title="Cómo apuntar una serie">
        Toca la casilla al terminar.
      </Tip>
      <Tip id="summary" title="Récords">
        Tus mejores marcas.
      </Tip>
    </>,
  );
  // Cuando el consejo no cerrado ya se ve, la consulta del otro también ha terminado
  expect(await screen.findByRole('complementary', { name: 'Consejo: Récords' })).toBeInTheDocument();
  expect(screen.queryByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' })).not.toBeInTheDocument();
  await resetTips();
  expect(await screen.findByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' })).toBeInTheDocument();
});

test('si no se puede guardar el cierre, lo dice', async () => {
  const user = userEvent.setup();
  renderTip();
  await screen.findByRole('complementary');
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('Sin espacio'));
  await user.click(screen.getByRole('button', { name: 'Entendido' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin espacio');
});
