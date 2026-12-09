import { useState } from 'react';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { addTemplate } from '../../db/templates';
import { ROUTINE_TEMPLATES, type RoutineTemplate } from '../../domain/templates';

/** Las plantillas de inicio con su descripción, sus ejercicios (plegados) y un botón para añadirlas. */
export function TemplateList({ onAdded }: { onAdded: (template: RoutineTemplate, routineIds: string[]) => void | Promise<void> }) {
  const exerciseMap = useExerciseMap();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function add(template: RoutineTemplate) {
    setBusy(true);
    setError(null);
    // Si onAdded devuelve una promesa y falla, el error se muestra aquí y los botones se reactivan.
    addTemplate(template.id)
      .then((ids) => onAdded(template, ids))
      .then(undefined, (e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
        setBusy(false);
      });
  }

  return (
    <>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <ul className="list template-list">
        {ROUTINE_TEMPLATES.map((t) => (
          <li key={t.id} className={`card template-card ${t.recommended ? 'is-recommended' : ''}`}>
            {t.recommended && (
              <span className="template-badge">
                <Icon name="sparkle" size={14} />
                Recomendada si empiezas
              </span>
            )}
            <h2>{t.name}</h2>
            <p className="template-desc">{t.description}</p>
            <p className="template-meta">
              {t.routines.length} rutinas: {t.routines.map((r) => r.name).join(' · ')}
            </p>
            <details className="template-details">
              <summary>
                Ver ejercicios
                <Icon name="chevronDown" size={18} className="help-chevron" />
              </summary>
              {t.routines.map((r) => (
                <div key={r.name} className="template-routine">
                  <h3>{r.name}</h3>
                  <ul>
                    {r.exercises.map((e) => (
                      <li key={e.exerciseId}>
                        {exerciseMap?.get(e.exerciseId)?.name ?? e.exerciseId}{' '}
                        <span className="muted">
                          {e.sets} × {e.repMin}–{e.repMax}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </details>
            <button
              className={`btn btn-block ${t.recommended ? 'btn-primary' : ''}`}
              aria-label={`Usar la plantilla ${t.name}`}
              disabled={busy}
              onClick={() => add(t)}
            >
              <Icon name="plus" size={18} />
              Usar esta plantilla
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
