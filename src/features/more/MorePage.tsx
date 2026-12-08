import { Link } from 'react-router-dom';

const LINKS = [
  { to: '/more/library', label: 'Biblioteca de ejercicios', icon: '📚' },
  { to: '/more/plates', label: 'Calculadora de discos', icon: '🏋️' },
  { to: '/more/settings', label: 'Ajustes', icon: '⚙️' },
  { to: '/more/backup', label: 'Copia de seguridad', icon: '💾' },
];

export function MorePage() {
  return (
    <>
      <header className="page-header">
        <h1>Más</h1>
      </header>
      <ul className="list">
        {LINKS.map((l) => (
          <li key={l.to} className="list-item">
            <Link to={l.to} className="row" style={{ flex: 1, color: 'inherit', textDecoration: 'none' }}>
              <span aria-hidden="true">{l.icon}</span>
              <span>{l.label}</span>
            </Link>
            <span className="muted" aria-hidden="true">›</span>
          </li>
        ))}
      </ul>
    </>
  );
}
