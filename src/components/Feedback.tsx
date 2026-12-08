import type { ReactNode } from 'react';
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
export function Hint({ children, icon = 'info' }: { children: ReactNode; icon?: IconName }) {
  return (
    <p className="hint">
      <Icon name={icon} size={16} />
      <span>{children}</span>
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
