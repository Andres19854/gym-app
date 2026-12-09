import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db } from '../../db/db';
import { useExerciseMap } from '../../db/exercises';
import { useSettings } from '../../db/settings';
import { getSetsBefore, getWorkoutSets, updateRoutineFromWorkout } from '../../db/workouts';
import { formatDuration } from '../../domain/format';
import { findNewRecords, totalVolume, type RecordHit } from '../../domain/stats';
import { formatWeight, type Unit } from '../../domain/units';
import { EmptyState, ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Stat } from '../../components/Stat';
import { Tip } from '../../components/Tip';

function describeRecord(hit: RecordHit, unit: Unit): string {
  switch (hit.kind) {
    case '1rm':
      return `nuevo 1RM estimado: ${formatWeight(hit.valueKg, unit)}`;
    case 'reps':
      return `más peso para ${hit.reps} reps: ${formatWeight(hit.valueKg, unit)}`;
    case 'volume':
      return `más volumen en una sesión: ${formatWeight(hit.valueKg, unit)}`;
  }
}

export function SummaryPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const workout = await db.workouts.get(id);
    if (!workout) return null;
    const sets = await getWorkoutSets(id);
    const exerciseIds = [...new Set(sets.map((s) => s.exerciseId))];
    const records = await Promise.all(
      exerciseIds.map(async (exerciseId) => ({
        exerciseId,
        hits: findNewRecords(await getSetsBefore(exerciseId, workout.startedAt), sets.filter((s) => s.exerciseId === exerciseId)),
      })),
    );
    return { workout, sets, records: records.filter((r) => r.hits.length > 0) };
  }, [id]);

  if (data === undefined) return null;
  if (data === null) {
    return (
      <>
        <header className="page-header">
          <h1>Entreno</h1>
        </header>
        <EmptyState icon="list" title="Entreno no encontrado">
          <p>Puede que lo hayas borrado. Tus entrenos terminados están en el historial.</p>
          <Link className="btn btn-primary btn-lg" to="/progress?vista=historial">
            Ver el historial
          </Link>
        </EmptyState>
      </>
    );
  }
  const { workout, sets, records } = data;
  const duration = (workout.endedAt ?? Date.now()) - workout.startedAt;

  const completed = sets.filter((s) => s.completed).length;
  const recordCount = records.reduce((n, r) => n + r.hits.length, 0);

  return (
    <>
      <div className="summary-hero">
        <div className="summary-badge" aria-hidden="true">
          <Icon name={recordCount > 0 ? 'trophy' : 'check'} size={38} />
        </div>
        <header className="page-header">
          <h1>¡Entreno terminado!</h1>
        </header>
        <p className="summary-sub">
          <strong>{workout.name}</strong>
          {recordCount > 0 ? ` · ${recordCount} ${recordCount === 1 ? 'récord nuevo' : 'récords nuevos'}` : ' · buen trabajo'}
        </p>
      </div>
      <div className="stats summary-stats">
        <Stat icon="clock" tone="accent" value={formatDuration(duration)} valueLabel="Duración del entreno" label="duración" />
        <Stat icon="check" tone="success" value={completed} valueLabel="Series completadas" label={completed === 1 ? 'serie' : 'series'} />
        <Stat icon="weight" value={formatWeight(totalVolume(sets), settings.unit)} valueLabel="Volumen total" label="volumen" />
      </div>
      <div className="mt-4">
        <Tip id="summary" title="Qué son los récords">
          Cuando superas tu mejor marca en un ejercicio (más peso para unas repeticiones, mejor 1RM estimado o más volumen en una sesión),
          sale aquí como récord. La primera vez que haces un ejercicio es tu punto de partida.
        </Tip>
      </div>
      {records.length > 0 && (
        <div className="card records mt-4">
          <h2>🏆 Récords</h2>
          <ul className="list">
            {records.flatMap((r) =>
              r.hits.map((hit) => (
                <li key={`${r.exerciseId}-${hit.kind}`} className="list-item">
                  <span className="record-icon" aria-hidden="true">
                    <Icon name={hit.kind === 'volume' ? 'weight' : hit.kind === '1rm' ? 'trophy' : 'trendUp'} size={16} />
                  </span>
                  <Link to={`/progress/exercise/${r.exerciseId}`}>
                    {`${exerciseMap?.get(r.exerciseId)?.name ?? 'Ejercicio'}: ${describeRecord(hit, settings.unit)}`}
                  </Link>
                </li>
              )),
            )}
          </ul>
        </div>
      )}
      {workout.routineId && (
        <>
          <button className="btn btn-block mt-4" disabled={updated}
            onClick={() => {
              setError(null);
              updateRoutineFromWorkout(workout.id).then(
                () => setUpdated(true),
                (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
              );
            }}
          >
            {updated ? 'Rutina actualizada ✓' : 'Actualizar rutina con los pesos de hoy'}
          </button>
          {!updated && (
            <p className="hint mt-4">
              <Icon name="info" size={16} />
              <span>Guarda en la rutina el peso más alto de hoy de cada ejercicio, para que la próxima vez partas de ahí.</span>
            </p>
          )}
        </>
      )}
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <button className="btn btn-primary btn-block btn-lg" onClick={() => navigate('/')}>
        Listo
      </button>
    </>
  );
}
