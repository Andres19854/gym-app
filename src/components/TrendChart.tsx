import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { useChartTheme } from './chartTheme';
import { timeDomain, type ChartPoint } from '../domain/exerciseProgress';
import { formatDate, formatShortDate } from '../domain/format';
import { formatNumber } from '../domain/units';

interface Props {
  /** Qué se dibuja, p. ej. «1RM estimado por sesión». Da nombre a la tabla alternativa. */
  title: string;
  /** Resumen en texto (último valor y cambio): la alternativa visible a la gráfica. */
  summary: string;
  points: ChartPoint[];
  formatValue: (value: number) => string;
  height?: number;
}

function TrendTooltip({ active, payload, formatValue }: TooltipContentProps & { formatValue: (v: number) => string }) {
  const point = payload?.[0]?.payload as ChartPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="chart-tooltip">
      <strong>{formatValue(point.value)}</strong>
      <span>{formatDate(point.t)}</span>
    </div>
  );
}

/** Línea de una sola serie a lo largo del tiempo, con resumen en texto y tabla oculta para lectores de pantalla. */
export function TrendChart({ title, summary, points, formatValue, height = 200 }: Props) {
  const theme = useChartTheme();
  const axisTick = { fill: theme.axis, fontSize: 12 };
  return (
    <figure className="chart" aria-label={title}>
      <figcaption className="chart-summary">{summary}</figcaption>
      <div aria-hidden="true">
        <LineChart responsive style={{ width: '100%', height }} data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke={theme.grid} strokeWidth={1} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={timeDomain(points)}
            tickFormatter={(t: number) => formatShortDate(t)}
            tick={axisTick}
            stroke={theme.grid}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis width={48} domain={['auto', 'auto']} tickFormatter={(v: number) => formatNumber(v)} tick={axisTick} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ stroke: theme.axis, strokeWidth: 1 }} content={(p) => <TrendTooltip {...p} formatValue={formatValue} />} />
          <Line
            type="linear"
            dataKey="value"
            stroke={theme.series}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            dot={{ r: 4, fill: theme.series, stroke: theme.surface, strokeWidth: 2 }}
            activeDot={{ r: 6, fill: theme.series, stroke: theme.surface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </div>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Valor</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.t}>
              <td>{formatDate(p.t)}</td>
              <td>{formatValue(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
