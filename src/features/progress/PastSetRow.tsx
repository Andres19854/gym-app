import { Icon } from '../../components/Icon';
import { NumberInput } from '../../components/NumberInput';
import type { WorkoutSet } from '../../db/types';
import type { SetPatch } from '../../db/workouts';
import { formatNumber, fromDisplay, toDisplay, type Unit } from '../../domain/units';
import { isValidReps, isValidWeight } from '../../domain/validation';
import { RPE_OPTIONS, setTypeCycle } from '../workout/SetRow';

interface Props {
  set: WorkoutSet;
  number: number;
  unit: Unit;
  onChange: (patch: SetPatch) => void;
  onDelete: () => void;
}

/** Fila editable de una serie ya hecha: tipo (botón que rota, como en el entreno), peso, reps, RPE y borrar. */
export function PastSetRow({ set, number, unit, onChange, onDelete }: Props) {
  const { info, next } = setTypeCycle(set.type);
  return (
    <div className="past-set-row" data-testid="past-set-row">
      <button className={`set-type t-${info.id}`} aria-label={`Tipo de la serie ${number}: ${info.label}`} onClick={() => onChange({ type: next })}>
        {info.id === 'normal' ? number : info.short}
      </button>
      <NumberInput
        label={`Peso serie ${number}`}
        value={toDisplay(set.weightKg, unit)}
        isValid={(n) => isValidWeight(fromDisplay(n, unit))}
        onCommit={(n) => onChange({ weightKg: fromDisplay(n, unit) })}
      />
      <NumberInput integer label={`Reps serie ${number}`} value={set.reps} isValid={isValidReps} onCommit={(reps) => onChange({ reps })} />
      <select
        className={`set-type ${set.rpe === undefined ? 'is-empty' : ''}`}
        aria-label={`RPE serie ${number}`}
        value={set.rpe ?? ''}
        onChange={(e) => onChange({ rpe: e.target.value === '' ? undefined : Number(e.target.value) })}
      >
        <option value="">RPE</option>
        {RPE_OPTIONS.map((r) => (
          <option key={r} value={r}>
            {formatNumber(r)}
          </option>
        ))}
      </select>
      <button className="btn btn-ghost btn-icon" aria-label={`Borrar serie ${number}`} onClick={onDelete}>
        <Icon name="trash" size={18} />
      </button>
    </div>
  );
}
