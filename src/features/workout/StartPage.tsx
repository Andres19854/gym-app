import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '../../db/db';
import { useRoutines } from '../../db/routines';
import { useSettings } from '../../db/settings';
import { useRestTimerContext } from './RestTimerProvider';
import { discardWorkout, getActiveWorkout, getLastFinishedRoutineId, startWorkout } from '../../db/workouts';
import { needsBackupReminder, nextRoutineId, startOfWeek, trainedDaysThisWeek, weekStreak } from '../../domain/schedule';
import { totalVolume } from '../../domain/stats';
import { formatWeight } from '../../domain/units';

export function StartPage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const routines = useRoutines();
  const timer = useRestTimerContext();
  const [error, setError] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const active = (await getActiveWorkout()) ?? null;
    const finished = await db.workouts.where('status').equals('finished').toArray();
    const weekStart = startOfWeek(Date.now());
    const thisWeekIds = finished.filter((w) => w.startedAt >= weekStart).map((w) => w.id);
    const weekSets = thisWeekIds.length ? await db.sets.where('workoutId').anyOf(thisWeekIds).toArray() : [];
    return {
      active,
      lastRoutineId: await getLastFinishedRoutineId(),
      finishedCount: finished.length,
      starts: finished.map((w) => w.startedAt),
      weekVolume: totalVolume(weekSets),
    };
  }, []);

  if (!data || !routines) return null;
  const now = Date.now();
  const next = routines.find((r) => r.id === nextRoutineId(routines, data.lastRoutineId));
  const active = data.active;

  async function begin(routineId?: string) {
    try {
      if (!active) await startWorkout(routineId);
      navigate('/workout');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function handleDiscard() {
    if (!active || !window.confirm('¿Descartar este entreno? Se perderán todas sus series.')) return;
    setError(null);
    discardWorkout(active.id).then(
      () => timer.skip(),
      (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
    );
  }

  return (
    <>
      <header className="page-header">
        <h1>Entrenar</h1>
      </header>
      {active && (
        <div className="banner banner-info">
          <span>
            Entreno en curso: <strong>{active.name}</strong>
          </span>
          <span className="row">
            <Link className="btn btn-primary btn-sm" to="/workout">
              Continuar
            </Link>
            <button className="btn btn-sm btn-danger" onClick={handleDiscard}>
              Descartar
            </button>
          </span>
        </div>
      )}
      {needsBackupReminder(settings.lastBackupAt, now, data.finishedCount) && (
        <div className="banner banner-warning">
          <span>Haz una copia de seguridad de tus datos.</span>
          <Link className="btn btn-sm" to="/more/backup">
            Copia
          </Link>
        </div>
      )}
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
      <div className="card stats">
        <div>
          <div className="stat-value" aria-label="Días entrenados esta semana">
            {trainedDaysThisWeek(data.starts, now)}
          </div>
          <div className="stat-label">días esta semana</div>
        </div>
        <div>
          <div className="stat-value" aria-label="Volumen esta semana">
            {formatWeight(Math.round(data.weekVolume), settings.unit)}
          </div>
          <div className="stat-label">volumen semanal</div>
        </div>
        <div>
          <div className="stat-value" aria-label="Racha en semanas">
            {weekStreak(data.starts, now)}
          </div>
          <div className="stat-label">semanas seguidas</div>
        </div>
      </div>
      {!active && (
        <>
          {next && (
            <button className="btn btn-primary btn-block" aria-label={`Empezar siguiente rutina: ${next.name}`} onClick={() => void begin(next.id)}>
              ▶ Empezar {next.name}
            </button>
          )}
          <h2 style={{ marginTop: 20 }}>Rutinas</h2>
          {routines.length === 0 && (
            <p className="muted">
              Crea tu primera rutina en la pestaña <Link to="/routines">Rutinas</Link>.
            </p>
          )}
          <ul className="list">
            {routines.map((r) => (
              <li key={r.id} className="list-item">
                <span>
                  {r.name}
                  <span className="block muted small">
                    {r.exercises.length} {r.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
                  </span>
                </span>
                <button className="btn btn-sm" aria-label={`Empezar ${r.name}`} onClick={() => void begin(r.id)}>
                  Empezar
                </button>
              </li>
            ))}
          </ul>
          <button className="btn btn-block" onClick={() => void begin()}>
            Entreno libre
          </button>
        </>
      )}
    </>
  );
}
