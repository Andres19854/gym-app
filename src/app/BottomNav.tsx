import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/', label: 'Entrenar', icon: '🏋️', end: true },
  { to: '/routines', label: 'Rutinas', icon: '📋', end: false },
  { to: '/progress', label: 'Progreso', icon: '📈', end: false },
  { to: '/body', label: 'Cuerpo', icon: '⚖️', end: false },
  { to: '/more', label: 'Más', icon: '☰', end: false },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
          <span className="tab-icon" aria-hidden="true">
            {t.icon}
          </span>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
