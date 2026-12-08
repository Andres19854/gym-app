import { useState } from 'react';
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
        style={{ marginTop: 8 }}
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
              <span className="block">{e.name}</span>
              <span className="block muted small">
                {muscleLabel(e.primaryMuscle)} · {equipmentLabel(e.equipment)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {all && list.length === 0 && <p className="muted">No hay resultados.</p>}
    </Sheet>
  );
}
