import type { RestTimerState } from './useRestTimer';
import { formatClock } from '../../domain/format';

export function RestTimerBar({ timer }: { timer: RestTimerState }) {
  if (!timer.running) return null;
  const pct = timer.totalSec ? Math.min(100, (timer.remainingSec / timer.totalSec) * 100) : 0;
  return (
    <div className="rest-timer" role="timer" aria-label="Descanso">
      <span className="clock-wrap">
        <span className="rest-label" aria-hidden="true">
          Descanso
        </span>
        <span className="clock">{formatClock(timer.remainingSec)}</span>
      </span>
      <button className="btn btn-sm" onClick={() => timer.add(-15)}>
        −15
      </button>
      <button className="btn btn-sm" onClick={() => timer.add(15)}>
        +15
      </button>
      <button className="btn btn-sm btn-primary" onClick={timer.skip}>
        Saltar
      </button>
      <div className="rest-progress" style={{ width: `${pct}%` }} />
    </div>
  );
}
