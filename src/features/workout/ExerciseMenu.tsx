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
  const items: { action: MenuAction; label: string; show: boolean; danger?: boolean }[] = [
    { action: 'note', label: '📝 Nota', show: true },
    { action: 'superset', label: linkedWithNext ? '🔗 Separar del siguiente' : '🔗 Superserie con el siguiente', show: canMoveDown },
    { action: 'up', label: '↑ Mover arriba', show: canMoveUp },
    { action: 'down', label: '↓ Mover abajo', show: canMoveDown },
    { action: 'replace', label: '🔁 Sustituir ejercicio', show: true },
    { action: 'removeSet', label: '➖ Quitar última serie', show: true },
    { action: 'plates', label: '🏋️ Calculadora de discos', show: true },
    { action: 'remove', label: '🗑️ Quitar ejercicio', show: true, danger: true },
  ];
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <button key={i.action} className={`btn ${i.danger ? 'btn-danger' : ''}`} onClick={() => onAction(i.action)}>
              {i.label}
            </button>
          ))}
      </div>
    </Sheet>
  );
}
