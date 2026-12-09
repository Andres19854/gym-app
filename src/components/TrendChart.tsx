import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { useChartTheme } from './chartTheme';
import { timeDomain, type ChartPoint } from '../domain/exerciseProgress';
import { formatDate, formatShortDate } from '../domain/format';
import { formatNumber } from '../domain/units';

export interface TrendChartProps {
  /** Qué se dibuja, p. ej. «1RM estimado por sesión». Da nombre a la tabla alternativa. */
  title: string;
  /** Resumen en texto (último valor y cambio): la alternativa visible a la gráfica. */
  summary: string;
  points: ChartPoint[];
  formatValue: (value: number) => string;
  height?: number;
  /**
   * Segunda línea opcional en las mismas fechas que `points` (p. ej. la media móvil de 7 días). Con ella, `points` se
   * dibujan solo como puntos tenues (sin línea que los una), la media como la línea principal y aparece una leyenda.
   */
  average?: { label: string; points: ChartPoint[] };
  /** Nombre de `points` en la leyenda, el tooltip y la tabla. */
  valueLabel?: string;
}

interface Row extends ChartPoint {
  avg?: number;
}

type TooltipExtra = { formatValue: (v: number) => string; valueLabel: string; averageLabel?: string };

function TrendTooltip({ active, payload, formatValue, valueLabel, averageLabel }: TooltipContentProps & TooltipExtra) {
  const row = payload?.[0]?.payload as Row | undefined;
  if (!active || !row) return null;
  if (!averageLabel) {
    return (
      <div className="chart-tooltip">
        <strong>{formatValue(row.value)}</strong>
        <span>{formatDate(row.t)}</span>
      </div>
    );
  }
  return (
    <div className="chart-tooltip">
      <strong>
        {valueLabel}: {formatValue(row.value)}
      </strong>
      {row.avg !== undefined && (
        <span>
          {averageLabel}: {formatValue(row.avg)}
        </span>
      )}
      <span>{formatDate(row.t)}</span>
    </div>
  );
}

/** Línea a lo largo del tiempo, con resumen en texto y tabla oculta para lectores de pantalla. */
export function TrendChart({ title, summary, points, formatValue, height = 200, average, valueLabel = 'Valor' }: TrendChartProps) {
  const theme = useChartTheme();
  const axisTick = { fill: theme.axis, fontSize: 12 };
  const averages = new Map(average?.points.map((p) => [p.t, p.value]));
  const rows: Row[] = points.map((p) => ({ ...p, avg: averages.get(p.t) }));
  return (
    <figure className="chart" aria-label={title}>
      <figcaption className="chart-summary">{summary}</figcaption>
      <div aria-hidden="true">
        {average && (
          <p className="chart-legend">
            <span>
              <span className="legend-swatch legend-dot" />
              {valueLabel}
            </span>
            <span>
              <span className="legend-swatch legend-line" />
              {average.label}
            </span>
          </p>
        )}
        <LineChart responsive style={{ width: '100%', height }} data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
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
          <Tooltip
            cursor={{ stroke: theme.axis, strokeWidth: 1 }}
            content={(p) => <TrendTooltip {...p} formatValue={formatValue} valueLabel={valueLabel} averageLabel={average?.label} />}
          />
          {average ? (
            <>
              {/* Los pesajes, solo como puntos tenues (sin línea que los una): la línea es la media. */}
              <Line
                type="linear"
                dataKey="value"
                stroke="none"
                dot={{ r: 3, fill: theme.muted, stroke: theme.surface, strokeWidth: 1 }}
                activeDot={{ r: 5, fill: theme.muted, stroke: theme.surface, strokeWidth: 2 }}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="avg"
                stroke={theme.series}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                dot={false}
                activeDot={{ r: 5, fill: theme.series, stroke: theme.surface, strokeWidth: 2 }}
                connectNulls
                isAnimationActive={false}
              />
            </>
          ) : (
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
          )}
        </LineChart>
      </div>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">{valueLabel}</th>
            {average && <th scope="col">{average.label}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.t}>
              <td>{formatDate(r.t)}</td>
              <td>{formatValue(r.value)}</td>
              {average && <td>{r.avg === undefined ? '—' : formatValue(r.avg)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
