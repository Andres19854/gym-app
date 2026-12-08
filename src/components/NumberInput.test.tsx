import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NumberInput } from './NumberInput';

test('confirma valores válidos con Enter', async () => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  render(<NumberInput label="Peso" value={60} onCommit={onCommit} />);
  const input = screen.getByLabelText('Peso');
  expect(input).toHaveValue('60');
  await user.clear(input);
  await user.type(input, '62,5{Enter}');
  expect(onCommit).toHaveBeenCalledWith(62.5);
});

test('marca los valores no válidos y no los confirma', async () => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  render(<NumberInput integer label="Reps" value={8} onCommit={onCommit} />);
  const input = screen.getByLabelText('Reps');
  await user.clear(input);
  await user.type(input, '8,5');
  await user.tab();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(onCommit).not.toHaveBeenCalled();
});

test('respeta isValid y no confirma si el valor no cambia', async () => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  render(<NumberInput label="Descanso" value={90} isValid={(n) => n <= 900} onCommit={onCommit} />);
  const input = screen.getByLabelText('Descanso');
  await user.clear(input);
  await user.type(input, '90');
  await user.tab();
  expect(onCommit).not.toHaveBeenCalled();
  await user.clear(input);
  await user.type(input, '1000');
  await user.tab();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(onCommit).not.toHaveBeenCalled();
});

test('se actualiza cuando cambia el valor externo', () => {
  const { rerender } = render(<NumberInput label="Peso" value={60} onCommit={() => {}} />);
  rerender(<NumberInput label="Peso" value={72.5} onCommit={() => {}} />);
  expect(screen.getByLabelText('Peso')).toHaveValue('72,5');
});
