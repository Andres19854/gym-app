import { useState } from 'react';
import { ExerciseSheet } from './ExerciseSheet';
import { EmptyState } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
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
      <div className="stack stack-tight mt-2">
        <select className="select" aria-label="Músculo" value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle | '')}>
          <option value="">Todos los músculos</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <label className="toggle-row">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Mostrar archivados
        </label>
      </div>
      {all && <p className="section-title">{list.length} ejercicios</p>}
      {all && list.length === 0 && (
        <EmptyState icon="search" title="Sin resultados">
          <p>Prueba con otra palabra, elige «Todos los músculos» o crea tu propio ejercicio con «+ Nuevo».</p>
        </EmptyState>
      )}
      {list.length > 0 && (
        <ul className="list list-group">
          {list.map((e) => (
            <li key={e.id} className="list-item">
              <button className="link" aria-label={e.archived ? `${e.name} (archivado)` : e.name} onClick={() => setEditing(e)}>
                <span className="block list-title">
                  {e.name}
                  {e.archived ? ' (archivado)' : ''}
                </span>
                <span className="block list-meta">
                  {muscleLabel(e.primaryMuscle)} · {equipmentLabel(e.equipment)}
                  {e.isCustom ? ' · Propio' : ''}
                </span>
              </button>
              <Icon name="chevronRight" size={20} className="chevron" />
            </li>
          ))}
        </ul>
      )}
      {editing && <ExerciseSheet exercise={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
