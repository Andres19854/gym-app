import { render, screen } from '@testing-library/react';
import { LazyTrendChart } from './LazyTrendChart';

test('carga la gráfica bajo demanda', async () => {
  const { container } = render(
    <LazyTrendChart title="Cintura" summary="Último: 82 cm" points={[{ t: new Date(2026, 11, 8, 12).getTime(), value: 82 }]} formatValue={(v) => `${v} cm`} />,
  );
  expect(container.querySelector('.chart-placeholder')).not.toBeNull();
  // la primera importación del trozo con Recharts puede tardar más que el tiempo de espera por defecto de 1 s
  expect(await screen.findByRole('figure', { name: 'Cintura' }, { timeout: 5000 })).toBeInTheDocument();
  expect(container.querySelector('.chart-placeholder')).toBeNull();
});
