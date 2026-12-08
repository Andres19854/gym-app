import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExercisePicker } from '../../components/ExercisePicker';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { NumberInput } from '../../components/NumberInput';
import { db } from '../../db/db';
import { useExerciseMap } from '../../db/exercises';
import { newId } from '../../db/id';
import { makeRoutineExercise, saveRoutine } from '../../db/routines';
import { useSettings } from '../../db/settings';
import type { Routine, RoutineExercise } from '../../db/types';
import { isLinkedWithNext, moveItem, normalizeSupersets, toggleSupersetWithNext } from '../../domain/supersets';

type NumericField = 'sets' | 'repMin' | 'repMax' | 'restSec' | 'incrementKg';
const FIELDS: { key: NumericField; label: string; integer: boolean }[] = [
  { key: 'sets', label: 'Series', integer: true },
  { key: 'repMin', label: 'Reps mín', integer: true },
  { key: 'repMax', label: 'Reps máx', integer: true },
  { key: 'restSec', label: 'Descanso (s)', integer: true },
  { key: 'incrementKg', label: 'Incremento (kg)', integer: false },
];

export function RoutineEditorPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const [draft, setDraft] = useState<Routine | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void db.routines.get(id).then((r) => {
      setDraft(r ?? null);
      setLoaded(true);
    });
  }, [id]);

  if (!loaded) return null;
  if (!draft) {
    return (
      <EmptyState icon="list" title="No encontrada">
        <p>
          Rutina no encontrada. <Link to="/routines">Volver</Link>
        </p>
      </EmptyState>
    );
  }

  const routine = draft;
  const setExercises = (exercises: RoutineExercise[]) => setDraft({ ...routine, exercises });
  const updateAt = (index: number, patch: Partial<RoutineExercise>) =>
    setExercises(routine.exercises.map((e, i) => (i === index ? { ...e, ...patch } : e)));
  const nameOf = (exerciseId: string) => exerciseMap?.get(exerciseId)?.name ?? 'Ejercicio';

  async function save() {
    try {
      await saveRoutine(routine);
      navigate('/routines');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Editar rutina</h1>
        <button className="btn btn-primary btn-sm" onClick={() => void save()}>
          <Icon name="check" size={16} />
          Guardar
        </button>
      </header>
      <label className="field editor-name">
        Nombre
        <input className="input" value={routine.name} onChange={(e) => setDraft({ ...routine, name: e.target.value })} />
      </label>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {routine.exercises.length > 0 && (
        <Hint>
          Para cada ejercicio: cuántas series haces, el rango de repeticiones que buscas (p. ej. 8–12), el descanso entre series en
          segundos y cuánto peso subir cuando completas el rango.
        </Hint>
      )}
      {routine.exercises.map((e, i) => {
        const name = nameOf(e.exerciseId);
        const linked = isLinkedWithNext(routine.exercises, i);
        return (
          <section key={e.exerciseId} aria-label={name} className={`card ${e.supersetGroup ? 'superset-bar' : ''}`}>
            <div className="editor-card-head">
              <span className="index-badge" aria-hidden="true">
                {i + 1}
              </span>
              <strong>{name}</strong>
              <div className="row" style={{ gap: 4 }}>
                <button className="btn btn-sm btn-icon btn-ghost" aria-label={`Subir ${name}`} disabled={i === 0} onClick={() => setExercises(normalizeSupersets(moveItem(routine.exercises, i, -1)))}>
                  <Icon name="arrowUp" size={18} />
                </button>
                <button
                  className="btn btn-sm btn-icon btn-ghost"
                  aria-label={`Bajar ${name}`}
                  disabled={i === routine.exercises.length - 1}
                  onClick={() => setExercises(normalizeSupersets(moveItem(routine.exercises, i, 1)))}
                >
                  <Icon name="arrowDown" size={18} />
                </button>
                <button
                  className="btn btn-sm btn-icon btn-ghost btn-danger"
                  aria-label={`Quitar ${name}`}
                  onClick={() => setExercises(normalizeSupersets(routine.exercises.filter((_, j) => j !== i)))}
                >
                  <Icon name="x" size={18} />
                </button>
              </div>
            </div>
            <div className="editor-fields">
              {FIELDS.map((f) => (
                <div key={f.key} className="field">
                  <span>{f.label}</span>
                  <NumberInput label={f.label} integer={f.integer} value={e[f.key]} onCommit={(v) => updateAt(i, { [f.key]: v } as Partial<RoutineExercise>)} />
                </div>
              ))}
            </div>
            {i < routine.exercises.length - 1 && (
              <button className={`btn btn-sm btn-block superset-toggle ${linked ? 'is-on' : ''}`} onClick={() => setExercises(toggleSupersetWithNext(routine.exercises, i, newId))}>
                <Icon name="link" size={16} />
                {linked ? 'Separar del siguiente' : 'Superserie con el siguiente'}
              </button>
            )}
          </section>
        );
      })}
      {routine.exercises.length > 1 && (
        <Hint icon="link">Superserie: haces dos ejercicios seguidos, sin descanso entre ellos, y descansas al terminar la ronda.</Hint>
      )}
      {routine.exercises.length === 0 && (
        <EmptyState icon="dumbbell" title="Añade ejercicios">
          <p>Elige de la biblioteca los ejercicios de esta rutina. Luego podrás ajustar series, repeticiones y descanso.</p>
        </EmptyState>
      )}
      <button className={`btn btn-block ${routine.exercises.length === 0 ? 'btn-primary btn-lg' : ''}`} onClick={() => setPicking(true)}>
        + Añadir ejercicio
      </button>
      {picking && (
        <ExercisePicker
          excludeIds={routine.exercises.map((e) => e.exerciseId)}
          onClose={() => setPicking(false)}
          onPick={(exerciseId) => {
            setExercises([...routine.exercises, makeRoutineExercise(exerciseId, settings)]);
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
