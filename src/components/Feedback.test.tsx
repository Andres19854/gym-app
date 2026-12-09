import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Hint } from './Feedback';

test('Hint sin «more» no necesita router ni pinta enlaces', () => {
  render(<Hint>Racha: semanas seguidas.</Hint>);
  expect(screen.getByText('Racha: semanas seguidas.')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test('Hint con «more» enlaza a la entrada de Ayuda', () => {
  render(
    <MemoryRouter>
      <Hint more="racha">Racha: semanas seguidas.</Hint>
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Más en Ayuda' })).toHaveAttribute('href', '/more/help#racha');
});
