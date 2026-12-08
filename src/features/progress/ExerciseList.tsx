import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { getExerciseActivity } from '../../db/progress';
import { formatDate, normalizeText } from '../../domain/format';

export function ExerciseList() {
  const activity = useLiveQuery(getExerciseActivity, []);
  const exerciseMap = useExerciseMap();
  const [query, setQuery] = useState('');
  if (!activity || !exerciseMap) return null;
  if (activity.length === 0) {
    return (
      <EmptyState icon="chart" title="Aún no hay ejercicios con datos">
        <p>Completa al menos una serie de trabajo (no de calentamiento) en un entreno y termínalo. Después verás aquí su gráfica y sus récords.</p>
        <Link className="btn btn-primary btn-lg" to="/">
          <Icon name="play" size={18} />
          Ir a Entrenar
        </Link>
      </EmptyState>
    );
  }

  const q = normalizeText(query.trim());
  const rows = activity.flatMap((a) => {
    const exercise = exerciseMap.get(a.exerciseId);
    return exercise && (!q || normalizeText(exercise.name).includes(q)) ? [{ ...a, exercise }] : [];
  });

  return (
    <>
      <input className="input" type="search" placeholder="Buscar…" aria-label="Buscar ejercicio" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Hint>Series de trabajo: las completadas que no son de calentamiento. Son las que cuentan para gráficas y récords.</Hint>
      {rows.length === 0 && (
        <EmptyState icon="search" title="Sin resultados">
          <p>Prueba con otra palabra. Aquí solo salen los ejercicios que ya has entrenado.</p>
        </EmptyState>
      )}
      {rows.length > 0 && (
        <ul className="list list-group">
          {rows.map((r) => (
            <li key={r.exerciseId} className="list-item">
              <Link className="list-link" to={`/progress/exercise/${r.exerciseId}`}>
                <span className="list-link-text">
                  <span className="block list-title">{r.exercise.name}</span>
                  <span className="block list-meta">
                    Última vez: {formatDate(r.lastAt)} · {r.sets === 1 ? '1 serie de trabajo' : `${r.sets} series de trabajo`}
                  </span>
                </span>
                <Icon name="chevronRight" size={20} className="chevron" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
