import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExercisePicker } from './ExercisePicker';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

test('busca, excluye y elige un ejercicio', async () => {
  const user = userEvent.setup();
  const onPick = vi.fn();
  render(<ExercisePicker onPick={onPick} onClose={() => {}} excludeIds={['press-banca-mancuernas']} />);
  await screen.findByRole('button', { name: 'Sentadilla' });
  await user.type(screen.getByLabelText('Buscar ejercicio'), 'banca');
  expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Press de banca con mancuernas' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Press de banca' }));
  expect(onPick).toHaveBeenCalledWith('press-banca');
});

test('filtra por músculo', async () => {
  const user = userEvent.setup();
  render(<ExercisePicker onPick={() => {}} onClose={() => {}} />);
  await screen.findByRole('button', { name: 'Sentadilla' });
  await user.selectOptions(screen.getByLabelText('Músculo'), 'biceps');
  expect(screen.getByRole('button', { name: 'Curl con barra' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument();
});

test('Cerrar llama a onClose', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<ExercisePicker onPick={() => {}} onClose={onClose} />);
  await user.click(screen.getByRole('button', { name: 'Cerrar' }));
  expect(onClose).toHaveBeenCalled();
});
