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
import { useExerciseMap } from '../../db/exercises';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Stat } from '../../components/Stat';

export function StartPage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const routines = useRoutines();
  const exerciseMap = useExerciseMap();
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

  const today = new Date(now).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const preview = (ids: string[]) =>
    exerciseMap
      ? ids
          .map((id) => exerciseMap.get(id)?.name)
          .filter(Boolean)
          .join(' · ')
      : '';
  const days = trainedDaysThisWeek(data.starts, now);
  const streak = weekStreak(data.starts, now);
  const countLabel = (n: number) => `${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}`;

  return (
    <>
      <header className="page-header">
        <div>
          <span className="eyebrow">{today}</span>
          <h1>Entrenar</h1>
        </div>
      </header>
      {active && (
        <div className="live-card">
          <span>
            <span className="live-dot" aria-hidden="true" /> Entreno en curso: <strong>{active.name}</strong>
          </span>
          <span className="row">
            <Link className="btn btn-primary btn-sm" to="/workout">
              <Icon name="play" size={16} />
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
          <span className="banner-text">
            <Icon name="save" size={18} />
            <span>Haz una copia de seguridad de tus datos.</span>
          </span>
          <Link className="btn btn-sm" to="/more/backup">
            Copia
          </Link>
        </div>
      )}
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {!active && next && (
        <section className="hero">
          <span className="eyebrow">Siguiente rutina</span>
          <h2 className="hero-title">{next.name}</h2>
          <p className="hero-meta">
            {countLabel(next.exercises.length)}
            {preview(next.exercises.map((e) => e.exerciseId)) && <> · {preview(next.exercises.map((e) => e.exerciseId))}</>}
          </p>
          <button className="btn btn-primary btn-lg" aria-label={`Empezar siguiente rutina: ${next.name}`} onClick={() => void begin(next.id)}>
            <Icon name="play" size={18} />
            Empezar {next.name}
          </button>
        </section>
      )}
      {!active && routines.length === 0 && (
        <section className="hero hero-empty">
          <span className="eyebrow">Empieza aquí</span>
          <h2 className="hero-title">Tu primer entreno</h2>
          <p>
            Crea tu primera rutina en la pestaña <Link to="/routines">Rutinas</Link> o parte de una plantilla ya hecha.
          </p>
          <p className="small">
            Una rutina es la lista de ejercicios de un día (por ejemplo «Pierna»). Si prefieres improvisar, empieza un entreno libre y
            añade los ejercicios sobre la marcha.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary btn-lg" to="/routines/templates">
              <Icon name="sparkle" size={18} />
              Elegir una plantilla
            </Link>
            <button className="btn btn-block" onClick={() => void begin()}>
              <Icon name="dumbbell" size={18} />
              Entreno libre
            </button>
          </div>
        </section>
      )}
      <h2 className="section-title">Esta semana</h2>
      <div className="stats">
        <Stat icon="calendar" tone="accent" value={days} valueLabel="Días entrenados esta semana" label={days === 1 ? 'día esta semana' : 'días esta semana'} />
        <Stat icon="weight" value={formatWeight(Math.round(data.weekVolume), settings.unit)} valueLabel="Volumen esta semana" label="volumen semanal" />
        <Stat icon="flame" tone="gold" value={streak} valueLabel="Racha en semanas" label={streak === 1 ? 'semana seguida' : 'semanas seguidas'} />
      </div>
      {!active && routines.length > 0 && (
        <>
          <h2 className="section-title">Rutinas</h2>
          <ul className="list">
            {routines.map((r) => (
              <li key={r.id} className="routine-row">
                <span className="tile-icon" aria-hidden="true">
                  {r.name.trim().charAt(0).toUpperCase() || '·'}
                </span>
                <span className="routine-row-body">
                  {r.name}
                  <span className="block list-meta">{countLabel(r.exercises.length)}</span>
                </span>
                <button className="btn btn-sm" aria-label={`Empezar ${r.name}`} onClick={() => void begin(r.id)}>
                  <Icon name="play" size={14} />
                  Empezar
                </button>
              </li>
            ))}
          </ul>
          <button className="btn btn-block" onClick={() => void begin()}>
            <Icon name="plus" size={18} />
            Entreno libre
          </button>
          <p className="hint mt-4">
            <Icon name="info" size={16} />
            <span>«Entreno libre» empieza un entreno vacío: añades los ejercicios que quieras sobre la marcha.</span>
          </p>
        </>
      )}
    </>
  );
}
