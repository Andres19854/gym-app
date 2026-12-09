import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';
import { completeWelcome } from '../db/onboarding';
import { resetAndSeed } from '../test/db';
import { createRoutineWith } from '../test/factories';

// La bienvenida solo sale en una app sin usar: estos tests parten de una app que ya la ha visto.
beforeEach(async () => {
  await resetAndSeed();
  await completeWelcome();
});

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
  const nav = await screen.findByRole('navigation', { name: 'Navegación principal' });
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

test('la primera vez, el inicio lleva a la bienvenida sin pestañas; «Saltar» vuelve a Entrenar', async () => {
  await resetAndSeed(); // app sin usar y sin haber visto la bienvenida
  const user = userEvent.setup();
  renderApp();
  expect(await screen.findByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Saltar' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Entrenar' })).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeInTheDocument();
});

test('con una rutina ya creada, el inicio no muestra la bienvenida aunque no se haya visto', async () => {
  await resetAndSeed();
  await createRoutineWith('Pierna', []);
  renderApp();
  expect(await screen.findByRole('heading', { level: 1, name: 'Entrenar' })).toBeInTheDocument();
});

test('la bienvenida se puede abrir a mano aunque ya se haya visto', async () => {
  renderApp('/welcome');
  expect(await screen.findByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeInTheDocument();
});

test('en `/` no pinta la barra de pestañas hasta saber si toca la bienvenida', async () => {
  await resetAndSeed(); // app sin usar: la bienvenida aún no se ha visto
  renderApp('/');
  expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument();
  expect(await screen.findByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument();
});

test('en `/` con bienvenida pendiente la barra no se pinta ni un instante, tampoco mientras carga su chunk', async () => {
  await resetAndSeed();
  renderApp('/');
  // En cada cambio del DOM hasta que la bienvenida aparece, la barra no puede estar.
  let seen = false;
  const observer = new MutationObserver(() => {
    if (screen.queryByRole('navigation', { name: 'Navegación principal' })) seen = true;
  });
  observer.observe(document.body, { childList: true, subtree: true });
  await screen.findByRole('heading', { level: 1, name: 'Te damos la bienvenida' });
  observer.disconnect();
  expect(seen).toBe(false);
});
