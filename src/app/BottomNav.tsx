import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon';

export const TABS: { to: string; label: string; icon: IconName; end: boolean }[] = [
  { to: '/', label: 'Entrenar', icon: 'dumbbell', end: true },
  { to: '/routines', label: 'Rutinas', icon: 'list', end: false },
  { to: '/progress', label: 'Progreso', icon: 'chart', end: false },
  { to: '/body', label: 'Cuerpo', icon: 'body', end: false },
  { to: '/more', label: 'Más', icon: 'grid', end: false },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
          <span className="tab-icon" aria-hidden="true">
            <Icon name={t.icon} size={22} />
          </span>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
