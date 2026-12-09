import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChangeDateSheet } from './ChangeDateSheet';
import { PastSetRow } from './PastSetRow';
import { BackButton, useGoBack } from '../../components/BackButton';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Stat } from '../../components/Stat';
import { db } from '../../db/db';
import { useExerciseMap } from '../../db/exercises';
import { addCompletedSet, changeWorkoutDate, deleteFinishedSet } from '../../db/history';
import { useSettings } from '../../db/settings';
import { discardWorkout, getWorkoutSets, updateSet } from '../../db/workouts';
import { formatDate, formatDuration, formatTime } from '../../domain/format';
import { totalVolume } from '../../domain/stats';
import { formatWeight } from '../../domain/units';

const HISTORY = '/progress?vista=historial';
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function WorkoutDetailPage() {
  const { id = '' } = useParams();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const goBack = useGoBack(HISTORY);
  const [error, setError] = useState<string | null>(null);
  /** Mientras se borra no pintamos nada: la consulta en vivo ya no encuentra el entreno pero aún no se ha vuelto atrás. */
  const [deleting, setDeleting] = useState(false);
  /** Momento en que se abrió la hoja de fecha (null = cerrada). */
  const [dateSheetAt, setDateSheetAt] = useState<number | null>(null);
  const data = useLiveQuery(async () => ({ id, workout: (await db.workouts.get(id)) ?? null, sets: await getWorkoutSets(id) }), [id]);

  // useLiveQuery devuelve el resultado anterior mientras cambia el id: no pintamos el entreno equivocado.
  if (!data || data.id !== id || !exerciseMap || deleting) return null;

  const header = (title: string) => (
    <header className="page-header detail-header">
      <BackButton fallback={HISTORY} />
      <h1>{title}</h1>
    </header>
  );
  const { workout, sets } = data;
  if (!workout) {
    return (
      <>
        {header('Entreno')}
        <EmptyState icon="list" title="Entreno no encontrado">
          <p>Puede que lo hayas borrado. Tus entrenos terminados están en el historial.</p>
          <Link className="btn btn-primary btn-lg" to={HISTORY}>
            Ver el historial
          </Link>
        </EmptyState>
      </>
    );
  }
  if (workout.status !== 'finished') {
    return (
      <>
        {header(workout.name)}
        <EmptyState icon="dumbbell" title="Entreno en curso">
          <p>Este entreno aún no ha terminado. Termínalo para verlo y corregirlo aquí.</p>
          <Link className="btn btn-primary btn-lg" to="/workout">
            Ir al entreno
          </Link>
        </EmptyState>
      </>
    );
  }

  function run(action: () => Promise<unknown>) {
    setError(null);
    action().catch((e: unknown) => setError(message(e)));
  }

  function handleDelete() {
    if (!window.confirm('¿Borrar este entreno? Se borrarán todas sus series.')) return;
    setError(null);
    setDeleting(true);
    discardWorkout(id).then(
      () => goBack(),
      (e: unknown) => {
        setDeleting(false);
        setError(message(e));
      },
    );
  }

  const exerciseIds = [...new Set([...workout.exercises.map((e) => e.exerciseId), ...sets.map((s) => s.exerciseId)])];
  const unit = settings.unit;
  const completed = sets.filter((s) => s.completed).length;

  return (
    <>
      {header(workout.name)}
      <p className="lead">
        {formatDate(workout.startedAt)} · {formatTime(workout.startedAt)}
      </p>
      <div className="stats">
        <Stat
          icon="clock"
          tone="accent"
          value={workout.endedAt === undefined ? '—' : formatDuration(workout.endedAt - workout.startedAt)}
          valueLabel="Duración del entreno"
          label="duración"
        />
        <Stat icon="check" tone="success" value={completed} valueLabel="Series completadas" label={completed === 1 ? 'serie' : 'series'} />
        <Stat icon="weight" value={formatWeight(totalVolume(sets), unit)} valueLabel="Volumen total" label="volumen" />
      </div>
      <div className="detail-actions">
        <button className="btn" onClick={() => setDateSheetAt(Date.now())}>
          <Icon name="calendar" size={18} />
          Cambiar fecha
        </button>
        <button className="btn btn-danger" onClick={handleDelete}>
          <Icon name="trash" size={18} />
          Borrar entreno
        </button>
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <Hint>
        Toca un peso o unas repeticiones para corregirlos. El círculo de la izquierda cambia el tipo de serie (C calentamiento, D
        dropset, F al fallo). Los récords y las gráficas se recalculan solos.
      </Hint>
      {exerciseIds.map((exerciseId) => {
        const name = exerciseMap.get(exerciseId)?.name ?? 'Ejercicio';
        const mine = sets.filter((s) => s.exerciseId === exerciseId);
        return (
          <section key={exerciseId} className="card exercise-card" aria-labelledby={`ej-${exerciseId}`}>
            <div className="exercise-head">
              <h2 id={`ej-${exerciseId}`}>
                <Link to={`/progress/exercise/${exerciseId}`}>{name}</Link>
              </h2>
            </div>
            {mine.length > 0 ? (
              <div className="past-set-head" aria-hidden="true">
                <span>Serie</span>
                <span>{unit}</span>
                <span>Reps</span>
                <span>RPE</span>
                <span />
              </div>
            ) : (
              <p className="muted small">Sin series. Añade una si se te olvidó apuntarla.</p>
            )}
            {mine.map((s, i) => (
              <PastSetRow
                key={s.id}
                set={s}
                number={i + 1}
                unit={unit}
                onChange={(patch) => run(() => updateSet(s.id, patch))}
                onDelete={() => {
                  if (window.confirm(`¿Borrar la serie ${i + 1} de ${name}?`)) run(() => deleteFinishedSet(s.id));
                }}
              />
            ))}
            {workout.exercises.some((e) => e.exerciseId === exerciseId) && (
              <button className="btn btn-sm btn-block add-set" aria-label={`Añadir serie a ${name}`} onClick={() => run(() => addCompletedSet(id, exerciseId))}>
                <Icon name="plus" size={16} />
                Añadir serie
              </button>
            )}
          </section>
        );
      })}
      {dateSheetAt !== null && (
        <ChangeDateSheet
          startedAt={workout.startedAt}
          duration={(workout.endedAt ?? workout.startedAt) - workout.startedAt}
          now={dateSheetAt}
          onSave={(ts) => changeWorkoutDate(id, ts)}
          onClose={() => setDateSheetAt(null)}
        />
      )}
    </>
  );
}
