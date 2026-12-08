import { useState } from 'react';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { filterExercises, useExercises } from '../db/exercises';
import { equipmentLabel, MUSCLES, muscleLabel, type Muscle } from '../db/types';

interface Props {
  onPick: (exerciseId: string) => void;
  onClose: () => void;
  excludeIds?: string[];
}

export function ExercisePicker({ onPick, onClose, excludeIds = [] }: Props) {
  const all = useExercises();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const list = filterExercises(all ?? [], query, muscle).filter((e) => !excludeIds.includes(e.id));

  return (
    <Sheet title="Elegir ejercicio" onClose={onClose}>
      <input
        className="input"
        type="search"
        placeholder="Buscar…"
        aria-label="Buscar ejercicio"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <select
        className="select"
        aria-label="Músculo"
        style={{ marginTop: 8, marginBottom: 8 }}
        value={muscle}
        onChange={(e) => setMuscle(e.target.value as Muscle | '')}
      >
        <option value="">Todos los músculos</option>
        {MUSCLES.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
      <ul className="list">
        {list.map((e) => (
          <li key={e.id} className="list-item">
            <button className="link" aria-label={e.name} onClick={() => onPick(e.id)}>
              <span className="block list-title">{e.name}</span>
              <span className="block list-meta">
                {muscleLabel(e.primaryMuscle)} · {equipmentLabel(e.equipment)}
              </span>
            </button>
            <Icon name="plus" size={20} className="chevron" />
          </li>
        ))}
      </ul>
      {all && list.length === 0 && (
        <div className="empty mt-4">
          <h2>No hay resultados.</h2>
          <p>Prueba con otra palabra o elige «Todos los músculos». Si no está, créalo en Más › Biblioteca.</p>
        </div>
      )}
    </Sheet>
  );
}
