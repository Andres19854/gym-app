import { Icon, type IconName } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';

export type MenuAction = 'note' | 'superset' | 'up' | 'down' | 'replace' | 'removeSet' | 'plates' | 'remove';

interface Props {
  title: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  linkedWithNext: boolean;
  onAction: (action: MenuAction) => void;
  onClose: () => void;
}

export function ExerciseMenu({ title, canMoveUp, canMoveDown, linkedWithNext, onAction, onClose }: Props) {
  // `label` es el nombre accesible de siempre (con su emoji); en pantalla se pinta un icono SVG y el texto sin emoji.
  const items: { action: MenuAction; label: string; text: string; icon: IconName; show: boolean; danger?: boolean }[] = [
    { action: 'note', label: '📝 Nota', text: 'Nota', icon: 'note', show: true },
    {
      action: 'superset',
      label: linkedWithNext ? '🔗 Separar del siguiente' : '🔗 Superserie con el siguiente',
      text: linkedWithNext ? 'Separar del siguiente' : 'Superserie con el siguiente',
      icon: 'link',
      show: canMoveDown,
    },
    { action: 'up', label: '↑ Mover arriba', text: 'Mover arriba', icon: 'arrowUp', show: canMoveUp },
    { action: 'down', label: '↓ Mover abajo', text: 'Mover abajo', icon: 'arrowDown', show: canMoveDown },
    { action: 'replace', label: '🔁 Sustituir ejercicio', text: 'Sustituir ejercicio', icon: 'swap', show: true },
    { action: 'removeSet', label: '➖ Quitar última serie', text: 'Quitar última serie', icon: 'minus', show: true },
    { action: 'plates', label: '🏋️ Calculadora de discos', text: 'Calculadora de discos', icon: 'plates', show: true },
    { action: 'remove', label: '🗑️ Quitar ejercicio', text: 'Quitar ejercicio', icon: 'trash', show: true, danger: true },
  ];
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="action-list">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <button key={i.action} className={`action ${i.danger ? 'is-danger' : ''}`} aria-label={i.label} onClick={() => onAction(i.action)}>
              <Icon name={i.icon} size={20} />
              <span>{i.text}</span>
            </button>
          ))}
      </div>
      {canMoveDown && (
        <p className="hint mt-4">
          <Icon name="info" size={16} />
          <span>Superserie: haces este ejercicio y el siguiente seguidos, y descansas al terminar los dos.</span>
        </p>
      )}
    </Sheet>
  );
}
