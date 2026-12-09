import { screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { ProgressPage } from './ProgressPage';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

function ProgressWithLocation() {
  const location = useLocation();
  return (
    <>
      <ProgressPage />
      <p data-testid="location">{location.pathname + location.search}</p>
    </>
  );
}

const renderProgress = (path: string) => renderAt(path, { '/progress': <ProgressWithLocation /> });

test('por defecto muestra el historial', async () => {
  renderProgress('/progress');
  expect(screen.getByRole('heading', { level: 1, name: 'Progreso' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Sección de progreso' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Historial' })).toBeChecked();
  expect(await screen.findByRole('heading', { name: 'Aún no hay entrenos' })).toBeInTheDocument();
});

test('abre la sección indicada en la URL y cambia de sección', async () => {
  const { user } = renderProgress('/progress?vista=calendario');
  expect(screen.getByRole('radio', { name: 'Calendario' })).toBeChecked();
  expect(await screen.findByRole('button', { name: 'Mes anterior' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Ejercicios' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/progress?vista=ejercicios');
  expect(await screen.findByRole('heading', { name: 'Aún no hay ejercicios con datos' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Volumen' }));
  expect(await screen.findByText(/Cada serie de trabajo completada cuenta 1/)).toBeInTheDocument();
});

test('una sección desconocida cae en el historial', () => {
  renderProgress('/progress?vista=otra');
  expect(screen.getByRole('radio', { name: 'Historial' })).toBeChecked();
});
