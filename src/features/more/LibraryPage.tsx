import { useState } from 'react';
import { ExerciseSheet } from './ExerciseSheet';
import { filterExercises, useExercises } from '../../db/exercises';
import { equipmentLabel, MUSCLES, muscleLabel, type Exercise, type Muscle } from '../../db/types';

export function LibraryPage() {
  const [showArchived, setShowArchived] = useState(false);
  const all = useExercises(showArchived);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null);
  const list = filterExercises(all ?? [], query, muscle);

  return (
    <>
      <header className="page-header">
        <h1>Biblioteca</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
          + Nuevo
        </button>
      </header>
      <input
        className="input"
        type="search"
        placeholder="Buscar…"
        aria-label="Buscar ejercicio"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="row" style={{ marginTop: 8 }}>
        <select className="select" aria-label="Músculo" value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle | '')}>
          <option value="">Todos los músculos</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <label className="row small" style={{ whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Mostrar archivados
        </label>
      </div>
      {all && <p className="muted small">{list.length} ejercicios</p>}
      <ul className="list">
        {list.map((e) => (
          <li key={e.id} className="list-item">
            <button className="link" aria-label={e.archived ? `${e.name} (archivado)` : e.name} onClick={() => setEditing(e)}>
              <span className="block">
                {e.name}
                {e.archived ? ' (archivado)' : ''}
              </span>
              <span className="block muted small">
                {muscleLabel(e.primaryMuscle)} · {equipmentLabel(e.equipment)}
                {e.isCustom ? ' · Propio' : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {editing && <ExerciseSheet exercise={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
