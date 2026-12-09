import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { LazyTrendChart } from '../../components/LazyTrendChart';
import { useToday } from '../../components/useToday';
import { getBodyLogs, saveMeasurements } from '../../db/body';
import type { BodyLog } from '../../db/types';
import {
  BODY_METRICS, bodyMetricValue, describeMeasurements, describeSince, formatDayLabel, formatMetric, hasMeasurements, logDay, measurementForm,
  measurementSeries, parseMeasurementForm, type BodyMetric,
} from '../../domain/body';
import { formatDate } from '../../domain/format';

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const fieldLabel = (m: (typeof BODY_METRICS)[number]) => (m.unit === 'cm' ? `${m.label} (cm)` : m.label);

/** Campos del día elegido. Se monta de nuevo (key) al cambiar de día, así arranca con los valores guardados de ese día. */
function MeasurementFields({ day, log }: { day: string; log?: BodyLog }) {
  const [form, setForm] = useState(() => measurementForm(log));
  const [invalid, setInvalid] = useState<BodyMetric[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const parsed = parseMeasurementForm(form);
    if (!parsed.ok) {
      setInvalid(parsed.invalid);
      const names = BODY_METRICS.filter((m) => parsed.invalid.includes(m.id)).map((m) => m.label);
      setError(`Revisa: ${names.join(', ')}. Las medidas van en cm (de 5 a 300) y la grasa en % (de 2 a 70).`);
      return;
    }
    setInvalid([]);
    const nothing = parsed.values.bodyFatPct === undefined && Object.values(parsed.values.measurements).every((cm) => cm === undefined);
    if (nothing && !(log && hasMeasurements(log))) {
      setError('Escribe al menos una medida.');
      return;
    }
    setSaving(true);
    try {
      await saveMeasurements(day, parsed.values, Date.now());
      setSaved(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)}>
      <Hint>Usa una cinta métrica flexible, sin apretar, siempre en el mismo punto y a la misma hora. Rellena solo lo que midas.</Hint>
      <div className="grid-2 measure-grid">
        {BODY_METRICS.map((m) => (
          <label key={m.id} className="field">
            {fieldLabel(m)}
            <input
              className={`input input-num ${invalid.includes(m.id) ? 'invalid' : ''}`}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={invalid.includes(m.id)}
              value={form[m.id]}
              onChange={(e) => {
                setForm({ ...form, [m.id]: e.target.value });
                setSaved(false);
              }}
            />
          </label>
        ))}
      </div>
      <Hint>
        El % de grasa es la parte de tu peso que es grasa. Lo dan algunas básculas (bioimpedancia) o un plicómetro y es orientativo: si no lo sabes, déjalo
        vacío.
      </Hint>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {saved && (
        <p className="notice" role="status">
          <Icon name="check" size={18} />
          Medidas del {formatDayLabel(day)} guardadas.
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={saving}>
        <Icon name="check" size={18} />
        Guardar medidas
      </button>
    </form>
  );
}

export function MeasurementsView() {
  const today = useToday();
  // `null` = hoy: la fecha sigue al reloj aunque la app se quede abierta de un día para otro.
  const [day, setDay] = useState<string | null>(null);
  const shownDay = day ?? today;
  const [metric, setMetric] = useState<BodyMetric | null>(null);
  const logs = useLiveQuery(getBodyLogs, []);
  if (!logs) return null;

  const measured = logs.filter(hasMeasurements);
  const available = BODY_METRICS.filter((m) => measured.some((l) => bodyMetricValue(l, m.id) !== undefined));
  const shown = available.find((m) => m.id === metric) ?? available[0];

  function pickDay(value: string) {
    setDay(value === '' || value === today ? null : value);
  }

  function edit(log: BodyLog) {
    pickDay(logDay(log));
    document.getElementById('medidas-form')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <section className="card" id="medidas-form" aria-labelledby="medidas-dia">
        <h2 id="medidas-dia">Medidas del día</h2>
        <label className="field">
          Fecha
          <input className="input" type="date" value={shownDay} max={today} onChange={(e) => pickDay(e.target.value)} />
        </label>
        <MeasurementFields key={shownDay} day={shownDay} log={logs.find((l) => logDay(l) === shownDay)} />
      </section>
      {!shown ? (
        <EmptyState icon="trendUp" title="Aún no hay medidas">
          <p>Empieza por la cintura, a la altura del ombligo: escríbela arriba y pulsa «Guardar medidas». Repite cada 2–4 semanas para ver cómo cambias.</p>
        </EmptyState>
      ) : (
        <>
          <section className="card" aria-labelledby="medidas-evolucion">
            <h2 id="medidas-evolucion">Evolución</h2>
            <label className="field">
              Medida
              <select className="select" value={shown.id} onChange={(e) => setMetric(e.target.value as BodyMetric)}>
                {available.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <LazyTrendChart
              key={shown.id}
              title={shown.label}
              summary={describeSince(measurementSeries(logs, shown.id), (v) => formatMetric(v, shown.id))}
              points={measurementSeries(logs, shown.id)}
              valueLabel={shown.label}
              formatValue={(v) => formatMetric(v, shown.id)}
            />
          </section>
          <section className="card" aria-labelledby="medidas-registros">
            <h2 id="medidas-registros">Registros</h2>
            <Hint>Toca un día para ver o corregir sus medidas. Para borrar una, vacía el campo y guarda.</Hint>
            <ul className="list">
              {[...measured].reverse().map((l) => (
                <li key={l.id} className="list-item">
                  <button type="button" className="link" aria-label={`Editar las medidas del ${formatDate(l.date)}`} onClick={() => edit(l)}>
                    <span className="list-title">{formatDate(l.date)}</span>
                    <span className="list-meta">{describeMeasurements(l)}</span>
                  </button>
                  <Icon name="chevronRight" size={18} className="chevron" />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
