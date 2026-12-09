import { readChartTheme } from './chartTheme';

afterEach(() => document.documentElement.removeAttribute('style'));

test('readChartTheme lee las variables CSS del documento', () => {
  const root = document.documentElement;
  root.style.setProperty('--chart-series', ' rgb(1, 2, 3) ');
  root.style.setProperty('--chart-muted', 'rgb(13, 14, 15)');
  root.style.setProperty('--chart-grid', 'rgb(4, 5, 6)');
  root.style.setProperty('--chart-axis', 'rgb(7, 8, 9)');
  root.style.setProperty('--chart-surface', 'rgb(10, 11, 12)');
  expect(readChartTheme()).toEqual({
    series: 'rgb(1, 2, 3)',
    muted: 'rgb(13, 14, 15)',
    grid: 'rgb(4, 5, 6)',
    axis: 'rgb(7, 8, 9)',
    surface: 'rgb(10, 11, 12)',
  });
});

test('sin variables definidas usa currentColor', () => {
  expect(readChartTheme()).toEqual({ series: 'currentColor', muted: 'currentColor', grid: 'currentColor', axis: 'currentColor', surface: 'currentColor' });
});
