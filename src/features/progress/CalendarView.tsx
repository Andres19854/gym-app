import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { Stat } from '../../components/Stat';
import { getFinishedWorkouts } from '../../db/progress';
import { addMonths, formatMonthParam, monthGrid, monthOf, monthStart, parseMonthParam, sameMonth, workoutsByDay, type MonthRef } from '../../domain/calendar';
import { formatLongDay, formatMonth, formatTime, isoDate } from '../../domain/format';
import { longestWeekStreak, weekStreak } from '../../domain/schedule';

const WEEKDAYS = [
  { short: 'L', long: 'lunes' },
  { short: 'M', long: 'martes' },
  { short: 'X', long: 'miércoles' },
  { short: 'J', long: 'jueves' },
  { short: 'V', long: 'viernes' },
  { short: 'S', long: 'sábado' },
  { short: 'D', long: 'domingo' },
];

export function CalendarView() {
  const [now] = useState(() => Date.now());
  const [params, setParams] = useSearchParams();
  // El mes vive en la URL (`mes=AAAA-MM`) para que Volver desde un entreno regrese al mismo mes.
  const month = parseMonthParam(params.get('mes'), now);
  const [openDayTs, setOpenDayTs] = useState<number | null>(null);
  const workouts = useLiveQuery(getFinishedWorkouts, []);
  if (!workouts) return null;

  function goToMonth(next: MonthRef) {
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (sameMonth(next, monthOf(now))) out.delete('mes');
        else out.set('mes', formatMonthParam(next));
        return out;
      },
      { replace: true },
    );
  }

  const starts = workouts.map((w) => w.startedAt);
  const byDay = workoutsByDay(workouts);
  const grid = monthGrid(month);
  const title = formatMonth(monthStart(month));
  const today = isoDate(now);
  const trainedInMonth = grid.flat().filter((ts) => ts !== null && byDay.has(isoDate(ts))).length;
  const current = weekStreak(starts, now);
  const best = longestWeekStreak(starts);
  // La lista de la hoja sale de los datos en vivo, no de una copia hecha al abrirla.
  const openList = openDayTs === null ? [] : (byDay.get(isoDate(openDayTs)) ?? []);

  return (
    <>
      <div className="stats">
        <Stat icon="flame" tone="gold" value={current} valueLabel="Racha actual" label={current === 1 ? 'semana seguida ahora' : 'semanas seguidas ahora'} />
        <Stat icon="trophy" tone="accent" value={best} valueLabel="Racha máxima" label={best === 1 ? 'semana, tu mejor racha' : 'semanas, tu mejor racha'} />
        <Stat icon="calendar" value={trainedInMonth} valueLabel="Días entrenados en el mes" label={`${trainedInMonth === 1 ? 'día' : 'días'} ${sameMonth(month, monthOf(now)) ? 'este mes' : `en ${title}`}`} />
      </div>
      <Hint more="racha">Racha: semanas seguidas (de lunes a domingo) con al menos un entreno. La semana en curso no la rompe hasta que termina.</Hint>
      <div className="card">
        <div className="calendar-header">
          <button className="btn btn-ghost btn-icon" aria-label="Mes anterior" onClick={() => goToMonth(addMonths(month, -1))}>
            <Icon name="chevronLeft" size={22} />
          </button>
          <h2 aria-live="polite">{title}</h2>
          <button className="btn btn-ghost btn-icon" aria-label="Mes siguiente" disabled={sameMonth(month, monthOf(now))} onClick={() => goToMonth(addMonths(month, 1))}>
            <Icon name="chevronRight" size={22} />
          </button>
        </div>
        <table className="calendar">
          <caption className="visually-hidden">Días entrenados en {title}</caption>
          <thead>
            <tr>
              {WEEKDAYS.map((d) => (
                <th key={d.long} scope="col" abbr={d.long}>
                  {d.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((week, i) => (
              <tr key={i}>
                {week.map((ts, j) => {
                  if (ts === null) return <td key={j} />;
                  const list = byDay.get(isoDate(ts)) ?? [];
                  const isToday = isoDate(ts) === today ? 'date' : undefined;
                  const day = new Date(ts).getDate();
                  return (
                    <td key={j}>
                      {list.length === 1 && (
                        <Link className="calendar-day trained" to={`/progress/workout/${list[0].id}`} aria-current={isToday} aria-label={`${formatLongDay(ts)}: entrenado`}>
                          {day}
                        </Link>
                      )}
                      {list.length > 1 && (
                        <button
                          className="calendar-day trained"
                          aria-current={isToday}
                          aria-label={`${formatLongDay(ts)}: ${list.length} entrenos`}
                          onClick={() => setOpenDayTs(ts)}
                        >
                          {day}
                        </button>
                      )}
                      {list.length === 0 && (
                        <span className="calendar-day" aria-current={isToday}>
                          {day}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {workouts.length === 0 && <Hint icon="calendar">Los días en los que termines un entreno aparecerán marcados en el calendario.</Hint>}
      {openDayTs !== null && openList.length > 0 && (
        <Sheet title={`Entrenos del ${formatLongDay(openDayTs)}`} onClose={() => setOpenDayTs(null)}>
          <ul className="list">
            {openList.map((w) => (
              <li key={w.id} className="list-item">
                <Link className="list-link" to={`/progress/workout/${w.id}`}>
                  <span className="list-link-text">
                    <span className="block list-title">{w.name}</span>
                    <span className="block list-meta">{formatTime(w.startedAt)}</span>
                  </span>
                  <Icon name="chevronRight" size={20} className="chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
