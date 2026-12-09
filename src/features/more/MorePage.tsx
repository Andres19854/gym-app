import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../../components/Icon';

const LINKS: { to: string; label: string; hint: string; icon: IconName; tone: string }[] = [
  { to: '/more/library', label: 'Biblioteca de ejercicios', hint: 'Busca, crea y archiva ejercicios', icon: 'book', tone: 'is-accent' },
  { to: '/more/plates', label: 'Calculadora de discos', hint: 'Qué discos poner en cada lado de la barra', icon: 'plates', tone: 'is-info' },
  { to: '/more/settings', label: 'Ajustes', hint: 'Unidad, descansos, barra y discos', icon: 'sliders', tone: 'is-violet' },
  { to: '/more/backup', label: 'Copia de seguridad', hint: 'Exporta o restaura tus datos', icon: 'save', tone: 'is-success' },
  { to: '/more/help', label: 'Ayuda', hint: 'Qué es RPE o 1RM, copias, instalar la app', icon: 'info', tone: 'is-gold' },
];

export function MorePage() {
  return (
    <>
      <header className="page-header">
        <h1>Más</h1>
      </header>
      <ul className="list list-group">
        {LINKS.map((l) => (
          <li key={l.to} className="list-item">
            <Link to={l.to} className="more-link">
              <span className={`tile-icon ${l.tone}`} aria-hidden="true">
                <Icon name={l.icon} size={20} />
              </span>
              <span className="more-link-text">
                <span className="block list-title">{l.label}</span>
                <span className="block list-meta">{l.hint}</span>
              </span>
              <Icon name="chevronRight" size={20} className="chevron" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
