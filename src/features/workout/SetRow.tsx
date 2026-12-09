import { Icon } from '../../components/Icon';
import { NumberInput } from '../../components/NumberInput';
import { SET_TYPES, type SetType, type WorkoutSet } from '../../db/types';
import type { SetPatch } from '../../db/workouts';
import { formatNumber, fromDisplay, toDisplay, type Unit } from '../../domain/units';
import { isValidReps, isValidWeight } from '../../domain/validation';

export const RPE_OPTIONS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

/** Tipo actual (un tipo desconocido cuenta como «normal») y el siguiente al pulsar el botón de tipo. */
export function setTypeCycle(type: SetType): { info: (typeof SET_TYPES)[number]; next: SetType } {
  const found = SET_TYPES.findIndex((t) => t.id === type);
  const index = found === -1 ? 0 : found;
  return { info: SET_TYPES[index], next: SET_TYPES[(index + 1) % SET_TYPES.length].id };
}

interface Props {
  set: WorkoutSet;
  number: number;
  previous?: WorkoutSet;
  unit: Unit;
  onChange: (patch: SetPatch) => void;
  onToggle: () => void;
}

export function SetRow({ set, number, previous, unit, onChange, onToggle }: Props) {
  const { info: typeInfo, next: nextType } = setTypeCycle(set.type);

  return (
    <div className={`set-row ${set.completed ? 'done' : ''}`} data-testid="set-row">
      <button className={`set-type t-${typeInfo.id}`} aria-label={`Tipo de la serie ${number}: ${typeInfo.label}`} onClick={() => onChange({ type: nextType })}>
        {typeInfo.id === 'normal' ? number : typeInfo.short}
      </button>
      <span className="set-prev">{previous ? `${formatNumber(toDisplay(previous.weightKg, unit))} × ${previous.reps}` : '—'}</span>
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
      <button className={`check ${set.completed ? 'on' : ''}`} aria-label={`Completar serie ${number}`} aria-pressed={set.completed} onClick={onToggle}>
        <Icon name="check" size={20} />
      </button>
    </div>
  );
}
