import { screen, within } from '@testing-library/react';
import { HelpPage } from './HelpPage';
import { renderAt } from '../../test/render';

const renderHelp = (path = '/more/help') => renderAt(path, { '/more/help': <HelpPage /> });

test('muestra las guías y el glosario', () => {
  renderHelp();
  expect(screen.getByRole('heading', { level: 1, name: 'Ayuda' })).toBeInTheDocument();
  const howto = screen.getByRole('region', { name: 'Cómo…' });
  expect(within(howto).getByRole('article', { name: 'Cómo instalar la app en iPhone' })).toHaveTextContent('Añadir a pantalla de inicio');
  const glossary = screen.getByRole('region', { name: 'Glosario' });
  expect(within(glossary).getByRole('article', { name: 'RPE' })).toHaveTextContent('te quedaban dos');
});

test('el buscador filtra sin tener en cuenta tildes ni mayúsculas', async () => {
  const { user } = renderHelp();
  await user.type(screen.getByRole('searchbox', { name: 'Buscar en la ayuda' }), 'ESFUERZO');
  expect(screen.getByRole('article', { name: 'RPE' })).toBeInTheDocument();
  expect(screen.queryByRole('article', { name: 'Volumen' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Cómo…' })).not.toBeInTheDocument();
  await user.clear(screen.getByRole('searchbox', { name: 'Buscar en la ayuda' }));
  await user.type(screen.getByRole('searchbox', { name: 'Buscar en la ayuda' }), 'xyzzy');
  expect(screen.getByRole('heading', { name: 'Sin resultados' })).toBeInTheDocument();
});

test('un enlace directo marca la entrada y la lleva a la vista', () => {
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  renderHelp('/more/help#rpe');
  const entry = screen.getByRole('article', { name: 'RPE' });
  expect(entry).toHaveClass('is-target');
  expect(entry).toHaveAttribute('id', 'help-rpe');
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
  expect(scrollIntoView.mock.contexts[0]).toBe(entry);
  expect(screen.getByRole('article', { name: 'Volumen' })).not.toHaveClass('is-target');
});

test('un enlace con un ancla mal escrita no rompe la pantalla', () => {
  renderHelp('/more/help#%E0%A4%A');
  expect(screen.getByRole('heading', { level: 1, name: 'Ayuda' })).toBeInTheDocument();
  expect(document.querySelector('.is-target')).toBeNull();
});
