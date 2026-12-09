import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

// Mensaje de error de una acción (sustituye al antiguo <p className="btn-danger">).
export function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="alert">
      <Icon name="alert" size={18} />
      {children}
    </p>
  );
}

// Explicación breve y secundaria para quien no conoce la jerga del gimnasio.
// Con `more` (id de una entrada de Ayuda) añade el enlace «Más en Ayuda» a `/more/help#<more>`.
export function Hint({ children, icon = 'info', more }: { children: ReactNode; icon?: IconName; more?: string }) {
  return (
    <p className="hint">
      <Icon name={icon} size={16} />
      <span>
        {children}
        {more && (
          <>
            {' '}
            <Link to={`/more/help#${more}`}>Más en Ayuda</Link>
          </>
        )}
      </span>
    </p>
  );
}

// Estado vacío con explicación y siguiente paso claro.
export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon" aria-hidden="true">
        <Icon name={icon} size={30} />
      </div>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
