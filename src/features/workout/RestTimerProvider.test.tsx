import { screen, waitFor } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { useRestTimerContext } from './RestTimerProvider';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(async () => {
  localStorage.clear();
  await resetAndSeed();
});

function Start() {
  const timer = useRestTimerContext();
  return (
    <>
      <button onClick={() => timer.start(1)}>Descansar</button>
      <Link to="/other">Salir</Link>
    </>
  );
}

test('el descanso sigue visible y avisa al terminar aunque cambies de pantalla', async () => {
  const vibrate = vi.fn();
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  const { user } = renderAt('/start', { '/start': <Start />, '/other': <p>Otra pantalla</p> });
  await user.click(screen.getByRole('button', { name: 'Descansar' }));
  expect(screen.getByRole('timer', { name: 'Descanso' })).toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Salir' }));
  expect(screen.getByText('Otra pantalla')).toBeInTheDocument();
  expect(screen.getByRole('timer', { name: 'Descanso' })).toBeInTheDocument();
  await waitFor(() => expect(vibrate).toHaveBeenCalledWith([200, 100, 200]), { timeout: 3000 });
  expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  delete (navigator as Partial<Navigator>).vibrate;
});
