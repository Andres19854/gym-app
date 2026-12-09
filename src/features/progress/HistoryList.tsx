import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { getFinishedWorkouts } from '../../db/progress';
import { formatDate, formatDuration } from '../../domain/format';
import { groupByMonth } from '../../domain/history';

export function HistoryList() {
  const workouts = useLiveQuery(getFinishedWorkouts, []);
  const exerciseMap = useExerciseMap();
  if (!workouts || !exerciseMap) return null;
  if (workouts.length === 0) {
    return (
      <EmptyState icon="calendar" title="Aún no hay entrenos">
        <p>Cuando termines tu primer entreno aparecerá aquí, con su fecha, su duración y sus ejercicios. Desde aquí podrás corregirlo.</p>
        <Link className="btn btn-primary btn-lg" to="/">
          <Icon name="play" size={18} />
          Ir a Entrenar
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      {groupByMonth(workouts).map((group) => (
        <section key={group.key} aria-labelledby={`mes-${group.key}`}>
          <h2 id={`mes-${group.key}`} className="section-title">
            {group.title}
          </h2>
          <ul className="list list-group">
            {group.items.map((w) => (
              <li key={w.id} className="list-item">
                <Link className="list-link" to={`/progress/workout/${w.id}`}>
                  <span className="tile-icon is-accent" aria-hidden="true">
                    {new Date(w.startedAt).getDate()}
                  </span>
                  <span className="list-link-text">
                    <span className="block list-title">{w.name}</span>
                    <span className="block list-meta">
                      {formatDate(w.startedAt)}
                      {w.endedAt !== undefined && ` · ${formatDuration(w.endedAt - w.startedAt)}`}
                    </span>
                    <span className="block list-meta">
                      {w.exercises.map((e) => exerciseMap.get(e.exerciseId)?.name ?? 'Ejercicio').join(' · ') || 'Sin ejercicios'}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={20} className="chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
