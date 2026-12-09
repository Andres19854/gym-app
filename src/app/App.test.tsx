import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';

const renderApp = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );

test('muestra las 5 pestañas y navega entre ellas', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <AppRoutes />
    </MemoryRouter>,
  );
  const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
  for (const label of ['Entrenar', 'Rutinas', 'Progreso', 'Cuerpo', 'Más']) {
    expect(within(nav).getByRole('link', { name: new RegExp(label) })).toBeInTheDocument();
  }
  await user.click(within(nav).getByRole('link', { name: /Rutinas/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Rutinas' })).toBeInTheDocument();
  await user.click(within(nav).getByRole('link', { name: /Cuerpo/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
});

test('una ruta desconocida redirige al inicio', async () => {
  render(
    <MemoryRouter initialEntries={['/no-existe']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { level: 1, name: 'Entrenar' })).toBeInTheDocument();
});

test('el detalle de un entreno tiene ruta', async () => {
  render(
    <MemoryRouter initialEntries={['/progress/workout/no-existe']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Entreno no encontrado' })).toBeInTheDocument();
});

test('el progreso de un ejercicio tiene ruta (carga perezosa)', async () => {
  render(
    <MemoryRouter initialEntries={['/progress/exercise/no-existe']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  // la primera importación del chunk (con Recharts) puede tardar más que el timeout por defecto de 1 s
  expect(await screen.findByRole('heading', { name: 'Ejercicio no encontrado' }, { timeout: 5000 })).toBeInTheDocument();
});

test('el comparador de fotos tiene ruta', async () => {
  render(
    <MemoryRouter initialEntries={['/body/compare']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Necesitas al menos dos fotos' })).toBeInTheDocument();
});

test('las plantillas tienen ruta', async () => {
  renderApp('/routines/templates');
  expect(await screen.findByRole('heading', { level: 1, name: 'Plantillas' })).toBeInTheDocument();
});

test('la ayuda tiene ruta y admite enlaces directos', async () => {
  Element.prototype.scrollIntoView = () => {};
  renderApp('/more/help#rpe');
  expect(await screen.findByRole('heading', { level: 1, name: 'Ayuda' })).toBeInTheDocument();
  expect(screen.getByRole('article', { name: 'RPE' })).toHaveClass('is-target');
});
