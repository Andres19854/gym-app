import { SetRow } from './SetRow';
import type { WorkoutExercise, WorkoutSet } from '../../db/types';
import type { SetPatch } from '../../db/workouts';
import { formatClock } from '../../domain/format';
import type { Suggestion } from '../../domain/progression';
import { formatWeight, type Unit } from '../../domain/units';

interface Props {
  entry: WorkoutExercise;
  name: string;
  sets: WorkoutSet[];
  previous: WorkoutSet[];
  suggestion: Suggestion | null;
  unit: Unit;
  onSetChange: (setId: string, patch: SetPatch) => void;
  onToggleSet: (set: WorkoutSet) => void;
  onAddSet: () => void;
  onApplySuggestion: () => void;
  onOpenMenu: () => void;
}

function suggestionText(s: Suggestion, unit: Unit): string {
  return s.kind === 'increase'
    ? `↑ Prueba ${formatWeight(s.weightKg, unit)} × ${s.reps}`
    : `= Mantén ${formatWeight(s.weightKg, unit)}, busca ${s.reps} reps`;
}

export function ExerciseCard(p: Props) {
  return (
    <section aria-label={p.name} className={`card ${p.entry.supersetGroup ? 'superset-bar' : ''}`}>
      <div className="row between">
        <div>
          <h2>{p.name}</h2>
          <div className="muted small">
            {p.entry.repMin}–{p.entry.repMax} reps · descanso {formatClock(p.entry.restSec)}
            {p.entry.supersetGroup ? ' · 🔗 Superserie' : ''}
          </div>
        </div>
        <button className="btn btn-ghost" aria-label={`Opciones de ${p.name}`} onClick={p.onOpenMenu}>
          ⋯
        </button>
      </div>
      {p.entry.note && <p className="muted small">📝 {p.entry.note}</p>}
      {p.suggestion && (
        <button className="chip chip-accent" onClick={p.onApplySuggestion}>
          {suggestionText(p.suggestion, p.unit)}
        </button>
      )}
      <div className="set-head" aria-hidden="true">
        <span>Serie</span>
        <span>Anterior</span>
        <span>{p.unit}</span>
        <span>Reps</span>
        <span>RPE</span>
        <span>✓</span>
      </div>
      {p.sets.map((s, i) => (
        <SetRow
          key={s.id}
          set={s}
          number={i + 1}
          previous={p.previous[i]}
          unit={p.unit}
          onChange={(patch) => p.onSetChange(s.id, patch)}
          onToggle={() => p.onToggleSet(s)}
        />
      ))}
      <button className="btn btn-sm btn-block" onClick={p.onAddSet}>
        + Serie
      </button>
    </section>
  );
}
