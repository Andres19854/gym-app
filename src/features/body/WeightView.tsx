import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState, type FormEvent } from 'react';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { LazyTrendChart } from '../../components/LazyTrendChart';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Stat } from '../../components/Stat';
import { useToday } from '../../components/useToday';
import { deleteWeight, getBodyLogs, logWeight } from '../../db/body';
import { useSettings } from '../../db/settings';
import {
  currentAverage, formatDayLabel, formatSignedWeight, isValidBodyWeight, logDay, weightChange, weightChangeTitle, weightChart, weightEntries, type WeightEntry,
} from '../../domain/body';
import { describeTrend, rangeStart, RANGES, type RangeId } from '../../domain/exerciseProgress';
import { formatDate } from '../../domain/format';
import { formatNumber, formatWeight, fromDisplay, toDisplay, type Unit } from '../../domain/units';
import { parseDecimal } from '../../domain/validation';

/** Registros que se ven en la lista antes de pulsar «Ver los N registros». */
const RECENT_SHOWN = 10;
const toText = (n: number): string => String(n).replace('.', ',');
const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/**
 * Registro rápido: viene relleno con el último peso, así que repetirlo es un solo toque en «Guardar peso».
 * Al cambiar de fecha, si ese día ya tiene peso se rellena con él.
 * `day` es `null` mientras la fecha sea «hoy»: así sigue al reloj aunque la app se quede abierta de un día para otro.
 */
function QuickWeightForm({ lastKg, unit, today, weightOfDay }: { lastKg?: number; unit: Unit; today: string; weightOfDay: (day: string) => number | undefined }) {
  const [text, setText] = useState(() => (lastKg === undefined ? '' : toText(toDisplay(lastKg, unit))));
  const [day, setDay] = useState<string | null>(null);
  const shownDay = day ?? today;
  const empty = text.trim() === '';
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function step(delta: number) {
    const current = parseDecimal(text);
    if (current === null) return;
    setText(toText(Math.max(0, Math.round((current + delta) * 10) / 10)));
    setInvalid(false);
    setSaved(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(null);
    const n = parseDecimal(text);
    const kg = n === null ? Number.NaN : fromDisplay(n, unit);
    if (!isValidBodyWeight(kg)) {
      setInvalid(true);
      setError(`Escribe tu peso en ${unit}, por ejemplo ${unit === 'kg' ? '72,5' : '160'}.`);
      return;
    }
    setInvalid(false);
    setSaving(true);
    try {
      await logWeight(shownDay, kg, Date.now());
      setSaved(`Peso del ${formatDayLabel(shownDay)} guardado: ${formatWeight(kg, unit)}.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" aria-labelledby="peso-nuevo" noValidate onSubmit={(e) => void submit(e)}>
      <h2 id="peso-nuevo">Registrar peso</h2>
      <div className="weight-stepper">
        <button type="button" className="btn btn-icon" aria-label={`Restar 0,1 ${unit}`} disabled={empty} onClick={() => step(-0.1)}>
          <Icon name="minus" size={20} />
        </button>
        <div className="weight-field">
          <input
            className={`input input-num weight-input ${invalid ? 'invalid' : ''}`}
            aria-label={`Peso (${unit})`}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={invalid}
            placeholder="0,0"
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(null);
            }}
          />
          <span className="weight-unit" aria-hidden="true">
            {unit}
          </span>
        </div>
        <button type="button" className="btn btn-icon" aria-label={`Sumar 0,1 ${unit}`} disabled={empty} onClick={() => step(0.1)}>
          <Icon name="plus" size={20} />
        </button>
      </div>
      <label className="field">
        Fecha
        <input
          className="input"
          type="date"
          value={shownDay}
          max={today}
          onChange={(e) => {
            const next = e.target.value === '' ? today : e.target.value;
            setDay(next === today ? null : next);
            // Al elegir un día con peso se enseña ese peso (si no, guardar sin mirar lo sustituiría por el último); sin peso, se deja lo escrito.
            const kg = weightOfDay(next);
            if (kg !== undefined) {
              setText(toText(toDisplay(kg, unit)));
              setInvalid(false);
            }
            setSaved(null);
          }}
        />
      </label>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {saved && (
        <p className="notice" role="status">
          <Icon name="check" size={18} />
          {saved}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={saving}>
        <Icon name="check" size={18} />
        Guardar peso
      </button>
    </form>
  );
}

export function WeightView() {
  const { unit } = useSettings();
  const today = useToday();
  // «Ahora» para el periodo de la gráfica: se captura una vez por día y se renueva cuando cambia el día.
  const now = useMemo(() => Date.now(), [today]);
  const [range, setRange] = useState<RangeId>('3M');
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const logs = useLiveQuery(getBodyLogs, []);
  if (!logs) return null;

  const entries = weightEntries(logs);
  const last = entries[entries.length - 1];
  // Con key={unit}, el campo se vuelve a rellenar en la unidad correcta si los ajustes cargan o cambian después.
  const weightOfDay = (d: string) => logs.find((l) => l.weightKg !== undefined && logDay(l) === d)?.weightKg;
  const form = <QuickWeightForm key={unit} lastKg={last?.weightKg} unit={unit} today={today} weightOfDay={weightOfDay} />;
  if (!last) {
    return (
      <>
        {form}
        <EmptyState icon="weight" title="Aún no has registrado tu peso">
          <p>Escribe tu peso arriba y pulsa «Guardar peso». Pésate a la misma hora, mejor por la mañana y en ayunas, para que los días se puedan comparar.</p>
        </EmptyState>
      </>
    );
  }

  const average = currentAverage(entries, now);
  // La media se enseña con un decimal: los centésimos solo serían ruido.
  const averageText = average === null ? '—' : `${formatNumber(Math.round(toDisplay(average, unit) * 10) / 10)} ${unit}`;
  const change = weightChange(entries);
  const changeTitle = change ? weightChangeTitle(change) : 'En 30 días';
  const chart = weightChart(entries, range, now, unit);
  const formatValue = (v: number) => `${formatNumber(v)} ${unit}`;
  const from = rangeStart(range, now);
  const inRange = entries.filter((e) => e.date >= from).reverse();
  const listed = showAll ? inRange : inRange.slice(0, RECENT_SHOWN);

  function remove(e: WeightEntry) {
    if (!window.confirm(`¿Borrar el peso del ${formatDate(e.date)}?`)) return;
    deleteWeight(e.id).then(
      () => setError(null),
      (err: unknown) => setError(errorText(err)),
    );
  }

  return (
    <>
      {form}
      <div className="stats">
        <Stat icon="weight" tone="accent" value={formatWeight(last.weightKg, unit)} label="Último peso" valueLabel={`Último peso: ${formatWeight(last.weightKg, unit)}`} />
        <Stat
          icon="trendUp"
          value={averageText}
          label="Media 7 días"
          valueLabel={average === null ? 'Media de 7 días: sin pesajes en la última semana' : `Media de 7 días: ${averageText}`}
        />
        <Stat
          icon="calendar"
          value={change ? formatSignedWeight(change.changeKg, unit) : '—'}
          label={changeTitle}
          valueLabel={`Cambio ${changeTitle.toLowerCase()}: ${change ? formatSignedWeight(change.changeKg, unit) : 'aún sin datos'}`}
        />
      </div>
      <p className="muted small body-note">
        {change
          ? `Frente a tu peso del ${formatDate(change.fromDate)} (${formatWeight(change.fromKg, unit)}).`
          : 'Cuando tengas un registro de hace al menos 30 días verás aquí cuánto has cambiado.'}
      </p>
      <section className="card" aria-labelledby="peso-evolucion">
        <h2 id="peso-evolucion">Evolución</h2>
        <SegmentedControl legend="Periodo" options={RANGES} value={range} onChange={setRange} />
        <Hint>
          La línea es tu media de los últimos 7 días: suaviza las subidas y bajadas de cada día (agua, comida, sal) y muestra tu tendencia real.
          Los puntos son cada pesaje.
        </Hint>
        {chart.points.length === 0 ? (
          <p className="muted">Sin registros en este periodo. Prueba con un periodo más largo.</p>
        ) : (
          <LazyTrendChart
            title="Peso corporal"
            summary={describeTrend(chart.points, formatValue)}
            points={chart.points}
            valueLabel="Peso"
            average={{ label: 'Media 7 días', points: chart.average }}
            formatValue={formatValue}
          />
        )}
      </section>
      {inRange.length > 0 && (
        <section className="card" aria-labelledby="peso-registros">
          <h2 id="peso-registros">Registros del periodo</h2>
          <Hint>¿Te equivocaste? Guarda otra vez el peso de ese día (se sustituye) o bórralo aquí.</Hint>
          {error && <ErrorAlert>{error}</ErrorAlert>}
          <ul className="list">
            {listed.map((e) => (
              <li key={e.id} className="list-item">
                <span>
                  <span className="block list-title">{formatWeight(e.weightKg, unit)}</span>
                  <span className="block list-meta">{formatDate(e.date)}</span>
                </span>
                <button type="button" className="btn btn-ghost btn-icon" aria-label={`Borrar el peso del ${formatDate(e.date)}`} onClick={() => remove(e)}>
                  <Icon name="trash" size={20} />
                </button>
              </li>
            ))}
          </ul>
          {listed.length < inRange.length && (
            <button type="button" className="btn btn-ghost btn-block" onClick={() => setShowAll(true)}>
              Ver los {inRange.length} registros
            </button>
          )}
        </section>
      )}
    </>
  );
}
