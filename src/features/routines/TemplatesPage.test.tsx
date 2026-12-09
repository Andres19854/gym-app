import { screen, waitFor, within } from '@testing-library/react';
import { TemplatesPage } from './TemplatesPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderPage = () => renderAt('/routines/templates', { '/routines/templates': <TemplatesPage /> });

test('muestra las tres plantillas con su descripción y sus ejercicios', async () => {
  renderPage();
  expect(screen.getByRole('heading', { level: 1, name: 'Plantillas' })).toBeInTheDocument();
  for (const name of ['Full body 3 días', 'Torso / Pierna (4 días)', 'Push / Pull / Legs']) {
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
  }
  expect(screen.getByText(/3 días por semana, todo el cuerpo/)).toBeInTheDocument();
  expect(screen.getByText('2 rutinas: Full body A · Full body B')).toBeInTheDocument();
  const fullBody = screen.getByRole('heading', { level: 2, name: 'Full body 3 días' }).closest('li')!;
  expect(await within(fullBody).findByText('Prensa de piernas')).toBeInTheDocument();
  expect(within(fullBody).getAllByText('3 × 10–12').length).toBeGreaterThan(0);
});

test('Full body se destaca como la recomendada si empiezas', () => {
  renderPage();
  const cards = screen.getAllByRole('listitem').filter((li) => li.classList.contains('template-card'));
  expect(cards.map((li) => within(li).queryByText('Recomendada si empiezas') !== null)).toEqual([true, false, false]);
  expect(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' })).toHaveClass('btn-primary');
  expect(screen.getByRole('button', { name: 'Usar la plantilla Push / Pull / Legs' })).not.toHaveClass('btn-primary');
});

test('usar una plantilla crea sus rutinas y vuelve a Rutinas', async () => {
  const { user } = renderPage();
  await user.click(screen.getByRole('button', { name: 'Usar la plantilla Torso / Pierna (4 días)' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/routines');
  await waitFor(async () =>
    expect((await db.routines.orderBy('order').toArray()).map((r) => r.name)).toEqual(['Torso A', 'Pierna A', 'Torso B', 'Pierna B']),
  );
});

test('si falla, muestra el error y deja volver a intentarlo', async () => {
  const { user } = renderPage();
  vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('Sin espacio'));
  await user.click(screen.getByRole('button', { name: 'Usar la plantilla Push / Pull / Legs' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin espacio');
  expect(screen.getByRole('button', { name: 'Usar la plantilla Push / Pull / Legs' })).toBeEnabled();
});
