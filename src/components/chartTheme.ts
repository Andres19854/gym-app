import { useState } from 'react';

/** Colores de las gráficas, leídos de las variables CSS del sistema de diseño (nunca hex en el código). */
export interface ChartTheme {
  series: string;
  /** Serie secundaria, más tenue (los pesos diarios bajo la media móvil). */
  muted: string;
  grid: string;
  axis: string;
  surface: string;
}

export const CHART_VARS: Record<keyof ChartTheme, string> = {
  series: '--chart-series',
  muted: '--chart-muted',
  grid: '--chart-grid',
  axis: '--chart-axis',
  surface: '--chart-surface',
};

export function readChartTheme(el: Element = document.documentElement): ChartTheme {
  const style = getComputedStyle(el);
  const read = (name: string) => style.getPropertyValue(name).trim() || 'currentColor';
  return {
    series: read(CHART_VARS.series),
    muted: read(CHART_VARS.muted),
    grid: read(CHART_VARS.grid),
    axis: read(CHART_VARS.axis),
    surface: read(CHART_VARS.surface),
  };
}

/** Lee el tema una vez al montar (la app tiene un único tema). */
export function useChartTheme(): ChartTheme {
  const [theme] = useState(() => readChartTheme());
  return theme;
}
