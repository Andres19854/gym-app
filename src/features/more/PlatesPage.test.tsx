import { screen, within } from '@testing-library/react';
import { PlatesPage } from './PlatesPage';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderPlates = (path = '/more/plates') => renderAt(path, { '/more/plates': <PlatesPage /> });

test('calcula los discos por lado con el peso de la URL', async () => {
  renderPlates('/more/plates?kg=100');
  const plates = await screen.findByLabelText('Discos por lado');
  expect(within(plates).getAllByText(/\d/).map((e) => e.textContent)).toEqual(['25', '15']);
  expect(screen.getByLabelText('Peso total')).toHaveValue('100');
});

test('avisa si el peso no se puede montar exacto', async () => {
  const { user } = renderPlates();
  const input = screen.getByLabelText('Peso total');
  expect(input).toHaveValue('60');
  await user.clear(input);
  await user.type(input, '61');
  await user.tab();
  expect(await screen.findByText('No se puede montar exacto. El más cercano es 60 kg.')).toBeInTheDocument();
});

test('solo la barra', async () => {
  renderPlates('/more/plates?kg=20');
  expect(await screen.findByText('Solo la barra.')).toBeInTheDocument();
});

test('un kg de la URL absurdo se sustituye por 60', async () => {
  for (const bad of ['Infinity', '-5', '0', '1e9', 'abc']) {
    const { unmount } = renderPlates(`/more/plates?kg=${bad}`);
    expect(screen.getByLabelText('Peso total')).toHaveValue('60');
    unmount();
  }
});
