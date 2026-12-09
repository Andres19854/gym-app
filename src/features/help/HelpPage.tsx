import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { HELP_ENTRIES } from './helpEntries';
import { BackButton } from '../../components/BackButton';
import { EmptyState } from '../../components/Feedback';
import { searchHelp, type HelpEntry } from '../../domain/help';

/** Id del elemento de cada entrada: `/more/help#rpe` lleva a `help-rpe`. */
export const helpAnchor = (id: string): string => `help-${id}`;

/** El ancla del enlace directo, sin «#». Un `%` mal escrito no rompe la pantalla: simplemente no marca nada. */
function decodeHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return '';
  }
}

const SECTIONS: { kind: HelpEntry['kind']; title: string }[] = [
  { kind: 'howto', title: 'Cómo…' },
  { kind: 'term', title: 'Glosario' },
];

export function HelpPage() {
  const { hash } = useLocation();
  const target = decodeHash(hash);
  const [query, setQuery] = useState('');
  const results = searchHelp(HELP_ENTRIES, query);

  // Enlace directo (p. ej. desde una ayuda de Progreso): lleva la entrada a la vista.
  useEffect(() => {
    if (target) document.getElementById(helpAnchor(target))?.scrollIntoView?.({ block: 'start' });
  }, [target]);

  return (
    <>
      <header className="page-header detail-header">
        <BackButton fallback="/more" />
        <h1>Ayuda</h1>
      </header>
      <input className="input" type="search" placeholder="Buscar…" aria-label="Buscar en la ayuda" value={query} onChange={(e) => setQuery(e.target.value)} />
      {results.length === 0 && (
        <div className="mt-4">
          <EmptyState icon="search" title="Sin resultados">
            <p>Prueba con otra palabra, por ejemplo «peso», «descanso» o «copia».</p>
          </EmptyState>
        </div>
      )}
      {SECTIONS.map(({ kind, title }) => {
        const entries = results.filter((e) => e.kind === kind);
        if (entries.length === 0) return null;
        return (
          <section key={kind} aria-label={title}>
            <h2 className="section-title">{title}</h2>
            {entries.map((e) => (
              <article
                key={e.id}
                id={helpAnchor(e.id)}
                className={`card help-entry ${e.id === target ? 'is-target' : ''}`}
                aria-labelledby={`${helpAnchor(e.id)}-title`}
              >
                <h3 id={`${helpAnchor(e.id)}-title`}>{e.title}</h3>
                {e.steps && (
                  <ol>
                    {e.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                )}
                {e.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </article>
            ))}
          </section>
        );
      })}
    </>
  );
}
