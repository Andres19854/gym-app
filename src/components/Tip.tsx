import { useState, type ReactNode } from 'react';
import { ErrorAlert } from './Feedback';
import { Icon } from './Icon';
import { dismissTip, useTipVisible } from '../db/onboarding';
import type { TipId } from '../db/types';

/**
 * Consejo de primera vez: una tarjeta discreta dentro de la página (nunca un modal) que se cierra con «Entendido»
 * y no vuelve a salir. Se pueden volver a mostrar desde Ajustes.
 */
export function Tip({ id, title, children }: { id: TipId; title: string; children: ReactNode }) {
  const visible = useTipVisible(id);
  const [error, setError] = useState<string | null>(null);
  if (!visible) return null;
  return (
    <aside className="tip" aria-label={`Consejo: ${title}`}>
      <span className="tip-icon" aria-hidden="true">
        <Icon name="sparkle" size={18} />
      </span>
      <div className="tip-body">
        <p className="tip-title">{title}</p>
        <p className="tip-text">{children}</p>
        {error && <ErrorAlert>{error}</ErrorAlert>}
      </div>
      <button
        className="btn btn-sm btn-ghost tip-dismiss"
        onClick={() => {
          setError(null);
          dismissTip(id).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
        }}
      >
        Entendido
      </button>
    </aside>
  );
}
