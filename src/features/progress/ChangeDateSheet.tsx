import { useState } from 'react';
import { ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { isoDate } from '../../domain/format';
import { startForDay } from '../../domain/history';

interface Props {
  startedAt: number;
  /** Duración del entreno en ms: al mover a hoy, debe terminar como mucho ahora. */
  duration: number;
  /** Momento en que se abrió la hoja: tope de la fecha (la hoja no lee el reloj al pintarse). */
  now: number;
  onSave: (newStartedAt: number) => Promise<void>;
  onClose: () => void;
}

export function ChangeDateSheet({ startedAt, duration, now, onSave, onClose }: Props) {
  const [day, setDay] = useState(() => isoDate(startedAt));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    const choice = startForDay(startedAt, day, now, duration);
    if ('error' in choice) {
      setError(choice.error);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(choice.startedAt);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <Sheet title="Cambiar fecha" onClose={onClose}>
      <label className="field">
        Fecha
        <input className="input" type="date" value={day} max={isoDate(now)} onChange={(e) => setDay(e.target.value)} />
      </label>
      <Hint>Se conservan la hora de inicio y la duración. Si eliges hoy y el entreno acabaría en el futuro, empezará antes para terminar ahora.</Hint>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <button className="btn btn-primary btn-block btn-lg" disabled={saving} onClick={() => void save()}>
        <Icon name="check" size={18} />
        Guardar fecha
      </button>
    </Sheet>
  );
}
