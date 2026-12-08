import { Link, useNavigate } from 'react-router-dom';
import { createRoutine, deleteRoutine, duplicateRoutine, moveRoutine, useRoutines } from '../../db/routines';

export function RoutinesPage() {
  const routines = useRoutines();
  const navigate = useNavigate();

  async function handleNew() {
    const id = await createRoutine();
    navigate(`/routines/${id}`);
  }

  return (
    <>
      <header className="page-header">
        <h1>Rutinas</h1>
        <button className="btn btn-primary btn-sm" onClick={() => void handleNew()}>
          + Nueva
        </button>
      </header>
      {routines?.length === 0 && (
        <p className="muted">Aún no tienes rutinas. Crea una, por ejemplo «Empuje», «Tirón» o «Pierna».</p>
      )}
      {routines?.map((r, i) => (
        <div key={r.id} className="card">
          <div className="row between">
            <Link to={`/routines/${r.id}`} style={{ color: 'inherit' }}>
              <h2>{r.name}</h2>
            </Link>
            <span className="muted small">
              {r.exercises.length} {r.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
            </span>
          </div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn-sm" aria-label={`Subir ${r.name}`} disabled={i === 0} onClick={() => void moveRoutine(r.id, -1)}>
              ↑
            </button>
            <button
              className="btn btn-sm"
              aria-label={`Bajar ${r.name}`}
              disabled={i === routines.length - 1}
              onClick={() => void moveRoutine(r.id, 1)}
            >
              ↓
            </button>
            <button className="btn btn-sm" aria-label={`Duplicar ${r.name}`} onClick={() => void duplicateRoutine(r.id)}>
              Duplicar
            </button>
            <button
              className="btn btn-sm btn-danger"
              aria-label={`Borrar ${r.name}`}
              onClick={() => {
                if (window.confirm(`¿Borrar la rutina «${r.name}»?`)) void deleteRoutine(r.id);
              }}
            >
              Borrar
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
