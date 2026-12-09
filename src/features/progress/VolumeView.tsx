import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { getWorkoutsSince } from '../../db/progress';
import { muscleLabel } from '../../db/types';
import { formatDayMonth, formatShortDate } from '../../domain/format';
import { heatLevel, lastWeekStarts, VOLUME_RULE, VOLUME_WEEKS, weeklyMuscleSets } from '../../domain/muscleVolume';
import { formatNumber } from '../../domain/units';

export function VolumeView() {
  const [now] = useState(() => Date.now());
  const data = useLiveQuery(() => getWorkoutsSince(lastWeekStarts(now, VOLUME_WEEKS)[0]), [now]);
  const exerciseMap = useExerciseMap();
  if (!data || !exerciseMap) return null;

  const { weekStarts, rows } = weeklyMuscleSets({ now, workouts: data.workouts, sets: data.sets, exercises: exerciseMap });
  const max = Math.max(0, ...rows.flatMap((r) => r.perWeek));
  const last = weekStarts.length - 1;

  return (
    <>
      <Hint more="volumen">Volumen: cuántas series de trabajo hace cada grupo muscular por semana. {VOLUME_RULE}</Hint>
      {rows.length === 0 ? (
        <EmptyState icon="body" title={`Sin series en las últimas ${VOLUME_WEEKS} semanas`}>
          <p>Termina un entreno con series de trabajo y verás aquí qué músculos has trabajado cada semana.</p>
          <Link className="btn btn-primary btn-lg" to="/">
            <Icon name="play" size={18} />
            Ir a Entrenar
          </Link>
        </EmptyState>
      ) : (
        <div className="card">
          <div className="table-scroll">
            <table className="heatmap">
              <caption>Series de trabajo por grupo muscular, últimas {VOLUME_WEEKS} semanas</caption>
              <thead>
                <tr>
                  <th scope="col">Músculo</th>
                  {weekStarts.map((w, i) => (
                    <th key={w} scope="col" aria-label={i === last ? 'Esta semana' : `Semana del ${formatShortDate(w)}`}>
                      {i === last ? 'Esta' : formatDayMonth(w).replace('/', '/\u200b')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.muscle}>
                    <th scope="row">{muscleLabel(r.muscle)}</th>
                    {r.perWeek.map((v, i) => (
                      <td key={weekStarts[i]} className={`heat heat-${heatLevel(v, max)}`}>
                        {formatNumber(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="heat-legend" aria-hidden="true">
            <span>Menos</span>
            {[1, 2, 3, 4].map((l) => (
              <span key={l} className={`heat-swatch heat-${l}`} />
            ))}
            <span>Más</span>
          </div>
        </div>
      )}
    </>
  );
}
