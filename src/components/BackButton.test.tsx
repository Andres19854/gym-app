import { screen } from '@testing-library/react';
import { Link, useLocation } from 'react-router-dom';
import { BackButton } from './BackButton';
import { renderAt } from '../test/render';

function List() {
  const location = useLocation();
  return (
    <>
      <p data-testid="list-location">{location.pathname + location.search}</p>
      <Link to="/detail">Abrir</Link>
    </>
  );
}

const routes = { '/list': <List />, '/detail': <BackButton fallback="/fallback" /> };

test('vuelve a la pantalla anterior, con su búsqueda', async () => {
  const { user } = renderAt('/list?vista=calendario', routes);
  await user.click(screen.getByRole('link', { name: 'Abrir' }));
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.getByTestId('list-location')).toHaveTextContent('/list?vista=calendario');
});

test('si se entró directamente, va a la ruta de respaldo', async () => {
  const { user } = renderAt('/detail', routes);
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/fallback');
});
