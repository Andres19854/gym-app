import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RestTimerBar } from './RestTimerBar';

const makeTimer = (running: boolean) => ({
  running, remainingSec: 75, totalSec: 90, start: vi.fn(), add: vi.fn(), skip: vi.fn(),
});

test('muestra el reloj y los controles', async () => {
  const user = userEvent.setup();
  const timer = makeTimer(true);
  render(<RestTimerBar timer={timer} />);
  expect(screen.getByRole('timer', { name: 'Descanso' })).toHaveTextContent('1:15');
  await user.click(screen.getByRole('button', { name: '+15' }));
  expect(timer.add).toHaveBeenCalledWith(15);
  await user.click(screen.getByRole('button', { name: '−15' }));
  expect(timer.add).toHaveBeenCalledWith(-15);
  await user.click(screen.getByRole('button', { name: 'Saltar' }));
  expect(timer.skip).toHaveBeenCalled();
});

test('no pinta nada si no está en marcha', () => {
  const { container } = render(<RestTimerBar timer={makeTimer(false)} />);
  expect(container).toBeEmptyDOMElement();
});
