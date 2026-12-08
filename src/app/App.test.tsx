import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';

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
