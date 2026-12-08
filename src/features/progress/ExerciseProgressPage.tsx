import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { RecordsTable } from './RecordsTable';
import { BackButton } from '../../components/BackButton';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TrendChart } from '../../components/TrendChart';
import { useExerciseMap } from '../../db/exercises';
import { getExerciseHistory } from '../../db/progress';
import { useSettings } from '../../db/settings';
import { SET_TYPES } from '../../db/types';
import {
  chartSeries, describeTrend, METRICS, RANGES, sessionPoints, sessionsNewestFirst, type Metric, type RangeId,
} from '../../domain/exerciseProgress';
import { formatDate } from '../../domain/format';
import { computeRecords } from '../../domain/stats';
import { formatNumber, formatWeight } from '../../domain/units';

const EXERCISES = '/progress?vista=ejercicios';

export function ExerciseProgressPage() {
  const { id = '' } = useParams();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const [metric, setMetric] = useState<Metric>('e1rm');
  const [range, setRange] = useState<RangeId>('3M');
  const [now] = useState(() => Date.now());
  const data = useLiveQuery(() => getExerciseHistory(id), [id]);

  // useLiveQuery devuelve el resultado anterior mientras cambia el id: no pintamos datos de otro ejercicio.
  if (!data || data.exerciseId !== id || !exerciseMap) return null;
  const exercise = exerciseMap.get(id);
  const header = (
    <header className="page-header detail-header">
      <BackButton fallback={EXERCISES} />
      <h1>{exercise?.name ?? 'Ejercicio'}</h1>
    </header>
  );
  if (!exercise) {
    return (
      <>
        {header}
        <EmptyState icon="search" title="Ejercicio no encontrado">
          <p>Elige uno de la lista de ejercicios de Progreso.</p>
          <Link className="btn btn-primary btn-lg" to={EXERCISES}>
            Ver ejercicios
          </Link>
        </EmptyState>
      </>
    );
  }

  const unit = settings.unit;
  const points = sessionPoints(data.sets, data.workouts);
  if (points.length === 0) {
    return (
      <>
        {header}
        <EmptyState icon="trendUp" title="Aún no hay sesiones">
          <p>Cuando termines un entreno con {exercise.name} verás aquí su evolución, tus récords y cada serie.</p>
          <Link className="btn btn-primary btn-lg" to="/">
            <Icon name="play" size={18} />
            Ir a Entrenar
          </Link>
        </EmptyState>
      </>
    );
  }

  const series = chartSeries(points, metric, range, now, unit);
  const formatValue = (v: number) => `${formatNumber(v)} ${unit}`;
  const selected = METRICS.find((m) => m.id === metric)!;

  return (
    <>
      {header}
      <section className="card" aria-labelledby="evolucion">
        <h2 id="evolucion">Evolución</h2>
        <SegmentedControl legend="Métrica" options={METRICS} value={metric} onChange={setMetric} />
        <SegmentedControl legend="Periodo" options={RANGES} value={range} onChange={setRange} />
        <Hint>{selected.hint}</Hint>
        {series.length === 0 ? (
          <p className="muted">Sin sesiones en este periodo. Prueba con un periodo más largo.</p>
        ) : (
          <TrendChart title={`${selected.label} por sesión`} summary={describeTrend(series, formatValue)} points={series} formatValue={formatValue} />
        )}
      </section>
      <section className="card" aria-labelledby="records">
        <h2 id="records">Récords</h2>
        <Hint icon="trophy">Lo mejor que has hecho nunca. «Mejor peso a 8 reps» es el mayor peso con el que hiciste al menos 8 repeticiones.</Hint>
        <RecordsTable records={computeRecords(data.sets)} unit={unit} />
      </section>
      <section className="card" aria-labelledby="historial-series">
        <h2 id="historial-series">Historial de series</h2>
        {sessionsNewestFirst(data.sets, data.workouts).map((s) => (
          <article key={s.workoutId} className="session" aria-labelledby={`sesion-${s.workoutId}`}>
            <h3 id={`sesion-${s.workoutId}`}>
              <Link to={`/progress/workout/${s.workoutId}`}>{formatDate(s.date)}</Link>
            </h3>
            <ol className="set-history">
              {s.sets.map((set) => {
                const type = SET_TYPES.find((t) => t.id === set.type);
                return (
                  <li key={set.id}>
                    {formatWeight(set.weightKg, unit)} × {set.reps}
                    {set.rpe !== undefined && ` @ ${formatNumber(set.rpe)}`}
                    {type && type.id !== 'normal' && <span className="muted"> · {type.label}</span>}
                  </li>
                );
              })}
            </ol>
          </article>
        ))}
      </section>
    </>
  );
}
