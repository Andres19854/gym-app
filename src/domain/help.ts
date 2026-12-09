import { normalizeText } from './format';

export interface HelpEntry {
  /** Ancla del enlace directo: `/more/help#<id>`. Letras minúsculas, números y guiones. */
  id: string;
  kind: 'term' | 'howto';
  title: string;
  /** Párrafos cortos en español llano. */
  body: string[];
  /** Pasos numerados (solo en las entradas «Cómo…»). */
  steps?: string[];
  /** Sinónimos para el buscador; no se muestran. */
  keywords?: string;
}

/**
 * Busca sin distinguir mayúsculas ni tildes. Cada palabra tiene que aparecer en el título, el texto, los pasos o los sinónimos.
 * Primero van las entradas cuyo título contiene todas las palabras; dentro de cada grupo se conserva el orden original.
 */
export function searchHelp(entries: HelpEntry[], query: string): HelpEntry[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries;
  const hits = entries.filter((e) => {
    const text = normalizeText([e.title, e.keywords ?? '', ...e.body, ...(e.steps ?? [])].join(' '));
    return words.every((w) => text.includes(w));
  });
  const inTitle = (e: HelpEntry) => words.every((w) => normalizeText(e.title).includes(w));
  return [...hits.filter(inTitle), ...hits.filter((e) => !inTitle(e))];
}
