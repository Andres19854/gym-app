import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { createExercise, deleteExercise, setExerciseArchived, updateExercise } from '../../db/exercises';
import { EQUIPMENT, equipmentLabel, MUSCLES, muscleLabel, type Equipment, type Exercise, type Muscle } from '../../db/types';

export function ExerciseSheet({ exercise, onClose }: { exercise?: Exercise; onClose: () => void }) {
  const editable = !exercise || exercise.isCustom;
  const [name, setName] = useState(exercise?.name ?? '');
  const [primaryMuscle, setPrimaryMuscle] = useState<Muscle>(exercise?.primaryMuscle ?? 'pecho');
  const [equipment, setEquipment] = useState<Equipment>(exercise?.equipment ?? 'barra');
  const [secondary, setSecondary] = useState<Muscle[]>(exercise?.secondaryMuscles ?? []);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const input = { name, primaryMuscle, equipment, secondaryMuscles: secondary.filter((m) => m !== primaryMuscle) };
  const toggleSecondary = (m: Muscle) => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]));

  return (
    <Sheet title={exercise ? exercise.name : 'Nuevo ejercicio'} onClose={onClose}>
      {editable ? (
        <>
          <label className="field">
            Nombre
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            Músculo principal
            <select className="select" value={primaryMuscle} onChange={(e) => setPrimaryMuscle(e.target.value as Muscle)}>
              {MUSCLES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Equipo
            <select className="select" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
              {EQUIPMENT.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="field">
            <legend>Músculos secundarios</legend>
            <div className="grid-2 grid-flush">
              {MUSCLES.filter((m) => m.id !== primaryMuscle).map((m) => (
                <label key={m.id} className="check-option">
                  <input type="checkbox" className="checkbox" checked={secondary.includes(m.id)} onChange={() => toggleSecondary(m.id)} />
                  {m.label}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      ) : (
        exercise && (
          <p className="hint">
            <Icon name="info" size={16} />
            <span>
            {muscleLabel(exercise.primaryMuscle)} · {equipmentLabel(exercise.equipment)}. Los ejercicios precargados no
            se pueden editar, pero puedes archivarlos para ocultarlos.
            </span>
          </p>
        )
      )}
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <div className="stack mt-4">
        {editable && (
          <button
            className="btn btn-primary btn-lg"
            onClick={() => void run(() => (exercise ? updateExercise(exercise.id, input) : createExercise(input)))}
          >
            Guardar
          </button>
        )}
        {exercise && (
          <Link className="btn" to={`/progress/exercise/${exercise.id}`}>
            <Icon name="chart" size={18} />
            Ver progreso
          </Link>
        )}
        {exercise && (
          <button className="btn" onClick={() => void run(() => setExerciseArchived(exercise.id, !exercise.archived))}>
            {exercise.archived ? 'Desarchivar' : 'Archivar'}
          </button>
        )}
        {exercise?.isCustom && (
          <button
            className="btn btn-ghost btn-danger"
            onClick={() => {
              if (window.confirm(`¿Borrar «${exercise.name}»?`)) void run(() => deleteExercise(exercise.id));
            }}
          >
            Borrar
          </button>
        )}
      </div>
    </Sheet>
  );
}
