import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../db/db';
import { useExerciseMap } from '../../db/exercises';
import { useSettings } from '../../db/settings';
import { getSetsBefore, getWorkoutSets, updateRoutineFromWorkout } from '../../db/workouts';
import { formatDuration } from '../../domain/format';
import { findNewRecords, totalVolume, type RecordHit } from '../../domain/stats';
import { formatWeight, type Unit } from '../../domain/units';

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
  if (data === null) return <p>Entreno no encontrado.</p>;
  const { workout, sets, records } = data;
  const duration = (workout.endedAt ?? Date.now()) - workout.startedAt;

  return (
    <>
      <header className="page-header">
        <h1>¡Entreno terminado!</h1>
      </header>
      <div className="card">
        <h2>{workout.name}</h2>
        <div className="stats">
          <div>
            <div className="stat-value" aria-label="Duración del entreno">
              {formatDuration(duration)}
            </div>
            <div className="stat-label">duración</div>
          </div>
          <div>
            <div className="stat-value" aria-label="Series completadas">
              {sets.filter((s) => s.completed).length}
            </div>
            <div className="stat-label">series</div>
          </div>
          <div>
            <div className="stat-value" aria-label="Volumen total">
              {formatWeight(totalVolume(sets), settings.unit)}
            </div>
            <div className="stat-label">volumen</div>
          </div>
        </div>
      </div>
      {records.length > 0 && (
        <div className="card">
          <h2>🏆 Récords</h2>
          <ul className="list">
            {records.flatMap((r) =>
              r.hits.map((hit) => (
                <li key={`${r.exerciseId}-${hit.kind}`} className="list-item">
                  {`${exerciseMap?.get(r.exerciseId)?.name ?? 'Ejercicio'}: ${describeRecord(hit, settings.unit)}`}
                </li>
              )),
            )}
          </ul>
        </div>
      )}
      {workout.routineId && (
        <button className="btn btn-block" disabled={updated}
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
      )}
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
      <button className="btn btn-primary btn-block" onClick={() => navigate('/')}>
        Listo
      </button>
    </>
  );
}
