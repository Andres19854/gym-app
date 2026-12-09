import { useSyncExternalStore } from 'react';
import { isoDate } from '../domain/format';

function subscribe(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange);
  window.addEventListener('focus', onChange);
  return () => {
    document.removeEventListener('visibilitychange', onChange);
    window.removeEventListener('focus', onChange);
  };
}

const today = (): string => isoDate(Date.now());

/**
 * Día de hoy (`AAAA-MM-DD`, hora local). Se calcula en cada render y se vuelve a pintar al volver a la app
 * (`visibilitychange` o `focus`): una PWA instalada puede quedarse abierta de un día para otro y no debe seguir en ayer.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribe, today);
}
