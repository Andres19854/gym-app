import { screen } from '@testing-library/react';
import { MorePage } from './MorePage';
import { renderAt } from '../../test/render';

test('enlaza a las herramientas', () => {
  renderAt('/more', { '/more': <MorePage /> });
  const links: [string, string][] = [
    ['Biblioteca de ejercicios', '#/more/library'],
    ['Calculadora de discos', '#/more/plates'],
    ['Ajustes', '#/more/settings'],
    ['Copia de seguridad', '#/more/backup'],
    ['Ayuda', '#/more/help'],
  ];
  for (const [name] of links) {
    expect(screen.getByRole('link', { name: new RegExp(name) })).toBeInTheDocument();
  }
});
