import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS = [
  { id: 'a', label: 'Uno' },
  { id: 'b', label: 'Dos' },
  { id: 'c', label: 'Tres' },
] as const;

function Harness({ onChange }: { onChange: (v: string) => void }) {
  const [value, setValue] = useState<'a' | 'b' | 'c'>('a');
  return (
    <SegmentedControl
      legend="Periodo"
      options={OPTIONS}
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
    />
  );
}

test('es un grupo de radios con nombre que cambia con clic y con flechas', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);
  expect(screen.getByRole('group', { name: 'Periodo' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Uno' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: 'Tres' }));
  expect(screen.getByRole('radio', { name: 'Tres' })).toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith('c');
  await user.keyboard('{ArrowLeft}');
  expect(screen.getByRole('radio', { name: 'Dos' })).toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith('b');
});
