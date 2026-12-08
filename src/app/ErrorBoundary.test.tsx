import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from './ErrorBoundary';

function Boom(): never {
  throw new Error('boom');
}

test('muestra un mensaje de recuperación en vez de una pantalla en blanco', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  window.location.hash = '#/progress';
  const user = userEvent.setup();
  render(
    <ErrorBoundary>
      <Boom />
    </ErrorBoundary>,
  );
  expect(screen.getByText('Algo ha fallado')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Copia de seguridad/ })).toHaveAttribute('href', '#/more/backup');
  await user.click(screen.getByRole('button', { name: 'Volver al inicio' }));
  expect(window.location.hash).toBe('#/');
});

test('se recupera cuando cambia resetKey', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let broken = true;
  function Maybe() {
    if (broken) throw new Error('boom');
    return <p>ok</p>;
  }
  const { rerender } = render(
    <ErrorBoundary resetKey="a">
      <Maybe />
    </ErrorBoundary>,
  );
  expect(screen.getByText('Algo ha fallado')).toBeInTheDocument();
  broken = false;
  rerender(
    <ErrorBoundary resetKey="b">
      <Maybe />
    </ErrorBoundary>,
  );
  expect(screen.getByText('ok')).toBeInTheDocument();
});
