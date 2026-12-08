import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SetRow } from './SetRow';
import type { WorkoutSet } from '../../db/types';

const set: WorkoutSet = {
  id: 's1', workoutId: 'w', exerciseId: 'e', index: 0, weightKg: 60, reps: 8, type: 'normal', completed: false,
};

test('muestra la serie anterior y edita peso, tipo, RPE y completado', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onToggle = vi.fn();
  render(<SetRow set={set} number={1} previous={{ ...set, weightKg: 57.5, reps: 10 }} unit="kg" onChange={onChange} onToggle={onToggle} />);
  expect(screen.getByText('57,5 × 10')).toBeInTheDocument();

  const weight = screen.getByLabelText('Peso serie 1');
  await user.clear(weight);
  await user.type(weight, '62,5');
  await user.tab();
  expect(onChange).toHaveBeenCalledWith({ weightKg: 62.5 });

  await user.click(screen.getByRole('button', { name: 'Tipo de la serie 1: Normal' }));
  expect(onChange).toHaveBeenCalledWith({ type: 'warmup' });

  await user.selectOptions(screen.getByLabelText('RPE serie 1'), '8.5');
  expect(onChange).toHaveBeenCalledWith({ rpe: 8.5 });

  await user.click(screen.getByRole('button', { name: 'Completar serie 1' }));
  expect(onToggle).toHaveBeenCalled();
});

test('sin serie anterior muestra un guion', () => {
  render(<SetRow set={set} number={1} unit="kg" onChange={() => {}} onToggle={() => {}} />);
  expect(screen.getByText('—')).toBeInTheDocument();
});

test('en lb convierte al mostrar y al guardar', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<SetRow set={{ ...set, weightKg: 100 }} number={2} unit="lb" onChange={onChange} onToggle={() => {}} />);
  const weight = screen.getByLabelText('Peso serie 2');
  expect(weight).toHaveValue('220,5');
  await user.clear(weight);
  await user.type(weight, '225');
  await user.tab();
  expect(onChange.mock.calls[0][0].weightKg).toBeCloseTo(102.06, 2);
});

test('un tipo de serie desconocido se trata como normal', () => {
  render(<SetRow set={{ ...set, type: 'rara' as never }} number={2} unit="kg" onChange={vi.fn()} onToggle={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Tipo de la serie 2: Normal' })).toHaveTextContent('2');
});
