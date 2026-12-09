import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { createRoutine, deleteRoutine, duplicateRoutine, moveRoutine, useRoutines } from '../../db/routines';
import type { Routine } from '../../db/types';

export function RoutinesPage() {
  const routines = useRoutines();
  const exerciseMap = useExerciseMap();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<unknown>) {
    setError(null);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }

  async function handleNew() {
    const id = await createRoutine();
    navigate(`/routines/${id}`);
  }

  const names = (r: Routine) =>
    exerciseMap
      ? r.exercises
          .map((e) => exerciseMap.get(e.exerciseId)?.name)
          .filter(Boolean)
          .join(' · ')
      : '';

  return (
    <>
      <header className="page-header">
        <h1>Rutinas</h1>
        <button className="btn btn-primary btn-sm" onClick={() => run(handleNew)}>
          + Nueva
        </button>
      </header>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {routines?.length === 0 && (
        <EmptyState icon="list" title="Sin rutinas todavía">
          <p>Aún no tienes rutinas. Si no sabes por dónde empezar, una plantilla te crea rutinas completas en un toque.</p>
          <p className="small">Una rutina es la lista de ejercicios que haces un día, con sus series, repeticiones y descanso.</p>
          <Link className="btn btn-primary btn-lg btn-block" to="/routines/templates">
            <Icon name="sparkle" size={18} />
            Crear desde plantilla
          </Link>
          <button className="btn btn-block" onClick={() => run(handleNew)}>
            <Icon name="plus" size={18} />
            Crear rutina vacía
          </button>
        </EmptyState>
      )}
      {routines && routines.length > 1 && (
        <Hint>Inicio te propone la siguiente rutina siguiendo este orden. Usa las flechas para cambiarlo.</Hint>
      )}
      {routines?.map((r, i) => (
        <div key={r.id} className="card routine-card">
          <Link to={`/routines/${r.id}`} className="routine-card-link">
            <span className="tile-icon" aria-hidden="true">
              {r.name.trim().charAt(0).toUpperCase() || '·'}
            </span>
            <span className="routine-card-body">
              <h2>{r.name}</h2>
              <span className="muted small">
                {r.exercises.length} {r.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
              </span>
              {names(r) && <span className="block routine-card-preview">{names(r)}</span>}
            </span>
            <Icon name="chevronRight" size={20} className="chevron" />
          </Link>
          <div className="routine-card-actions">
            <button className="btn btn-sm btn-icon" aria-label={`Subir ${r.name}`} disabled={i === 0} onClick={() => run(() => moveRoutine(r.id, -1))}>
              <Icon name="arrowUp" size={18} />
            </button>
            <button
              className="btn btn-sm btn-icon"
              aria-label={`Bajar ${r.name}`}
              disabled={i === routines.length - 1}
              onClick={() => run(() => moveRoutine(r.id, 1))}
            >
              <Icon name="arrowDown" size={18} />
            </button>
            <span className="spacer" />
            <button className="btn btn-sm btn-ghost" aria-label={`Duplicar ${r.name}`} onClick={() => run(() => duplicateRoutine(r.id))}>
              <Icon name="copy" size={16} />
              Duplicar
            </button>
            <button
              className="btn btn-sm btn-ghost btn-danger"
              aria-label={`Borrar ${r.name}`}
              onClick={() => {
                if (window.confirm(`¿Borrar la rutina «${r.name}»?`)) run(() => deleteRoutine(r.id));
              }}
            >
              <Icon name="trash" size={16} />
              Borrar
            </button>
          </div>
        </div>
      ))}
      {routines && routines.length > 0 && (
        <Link className="btn btn-block" to="/routines/templates">
          <Icon name="sparkle" size={18} />
          Crear desde plantilla
        </Link>
      )}
    </>
  );
}
