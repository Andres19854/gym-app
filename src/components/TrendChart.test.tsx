import { render, screen, within } from '@testing-library/react';
import { TrendChart } from './TrendChart';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
const points = [
  { t: at(2026, 11, 1), value: 76 },
  { t: at(2026, 12, 1), value: 88.67 },
];
const kg = (v: number) => `${String(v).replace('.', ',')} kg`;

test('dibuja la línea y ofrece resumen y tabla accesibles', () => {
  const { container } = render(<TrendChart title="1RM estimado por sesión" summary="Último: 88,67 kg" points={points} formatValue={kg} />);
  const figure = screen.getByRole('figure', { name: '1RM estimado por sesión' });
  expect(within(figure).getByText('Último: 88,67 kg')).toBeInTheDocument();
  const table = screen.getByRole('table', { name: '1RM estimado por sesión' });
  const rows = within(table).getAllByRole('row');
  expect(rows).toHaveLength(3);
  expect(rows[2]).toHaveTextContent('88,67 kg');
  // jsdom no mide el contenedor, pero con `responsive` Recharts dibuja igualmente el SVG
  expect(container.querySelector('.recharts-line-curve')).not.toBeNull();
  expect(container.querySelectorAll('.recharts-line-dots circle')).toHaveLength(2);
});

test('un solo punto también se dibuja', () => {
  const { container } = render(<TrendChart title="Peso máximo" summary="Último: 80 kg" points={[{ t: at(2026, 12, 1), value: 80 }]} formatValue={kg} />);
  expect(container.querySelectorAll('.recharts-line-dots circle')).toHaveLength(1);
});

test('con media móvil dibuja dos líneas, una leyenda y una columna más en la tabla', () => {
  const weights = [
    { t: at(2026, 12, 1), value: 80 },
    { t: at(2026, 12, 2), value: 82 },
    { t: at(2026, 12, 3), value: 78 },
  ];
  const average = { label: 'Media 7 días', points: [{ t: at(2026, 12, 1), value: 80 }, { t: at(2026, 12, 2), value: 81 }, { t: at(2026, 12, 3), value: 80 }] };
  const { container } = render(<TrendChart title="Peso corporal" summary="Último: 78 kg" points={weights} formatValue={kg} valueLabel="Peso" average={average} />);
  const curves = container.querySelectorAll('.recharts-line-curve');
  expect(curves).toHaveLength(2);
  expect(curves[0]).toHaveAttribute('stroke', 'none'); // los pesos: puntos tenues, sin línea que los una
  expect(curves[1]).not.toHaveAttribute('stroke', 'none'); // la media: la línea principal
  expect(container.querySelectorAll('.recharts-line-dots circle')).toHaveLength(3); // solo los pesos llevan puntos
  expect(screen.getByText('Media 7 días', { selector: '.chart-legend span' })).toBeInTheDocument();
  const table = screen.getByRole('table', { name: 'Peso corporal' });
  expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Fecha', 'Peso', 'Media 7 días']);
  expect(within(table).getAllByRole('row')[2]).toHaveTextContent('82 kg81 kg');
});
