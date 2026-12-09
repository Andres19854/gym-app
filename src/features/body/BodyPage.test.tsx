import { screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { BodyPage } from './BodyPage';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

function BodyWithLocation() {
  const location = useLocation();
  return (
    <>
      <BodyPage />
      <p data-testid="location">{location.pathname + location.search}</p>
    </>
  );
}

const renderBody = (path: string) => renderAt(path, { '/body': <BodyWithLocation /> });

test('por defecto muestra el peso', async () => {
  renderBody('/body');
  expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Sección de cuerpo' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Peso' })).toBeChecked();
  expect(await screen.findByRole('button', { name: 'Guardar peso' })).toBeInTheDocument();
});

test('abre la sección de la URL y cambia de sección', async () => {
  const { user } = renderBody('/body?vista=fotos');
  expect(screen.getByRole('radio', { name: 'Fotos' })).toBeChecked();
  expect(await screen.findByRole('heading', { name: 'Aún no hay fotos' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Medidas' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/body?vista=medidas');
  expect(await screen.findByRole('button', { name: 'Guardar medidas' })).toBeInTheDocument();
});

test('una sección desconocida cae en el peso', () => {
  renderBody('/body?vista=otra');
  expect(screen.getByRole('radio', { name: 'Peso' })).toBeChecked();
});
