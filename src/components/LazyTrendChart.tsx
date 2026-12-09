import { lazy, Suspense } from 'react';
import type { TrendChartProps } from './TrendChart';

// Recharts pesa ~400 kB: se descarga solo cuando una pantalla pinta una gráfica (trozo aparte, precacheado por el service worker).
const TrendChart = lazy(() => import('./TrendChart').then((m) => ({ default: m.TrendChart })));

/** `TrendChart` cargado bajo demanda. Mientras llega, reserva el alto de la gráfica para que la página no salte. */
export function LazyTrendChart(props: TrendChartProps) {
  return (
    <Suspense fallback={<div className="chart-placeholder" style={{ height: props.height ?? 200 }} aria-hidden="true" />}>
      <TrendChart {...props} />
    </Suspense>
  );
}
