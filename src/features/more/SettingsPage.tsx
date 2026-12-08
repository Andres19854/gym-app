import { useEffect, useState } from 'react';
import { NumberInput } from '../../components/NumberInput';
import { updateSettings, useSettings } from '../../db/settings';
import type { Settings } from '../../db/types';
import { parseDecimal } from '../../domain/validation';

export function SettingsPage() {
  const s = useSettings();
  const [platesText, setPlatesText] = useState<string | null>(null);
  const [platesError, setPlatesError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ usedMb: number; persisted: boolean } | null>(null);

  useEffect(() => {
    void (async () => {
      if (!navigator.storage?.estimate) return;
      const estimate = await navigator.storage.estimate();
      const persisted = (await navigator.storage.persisted?.()) ?? false;
      setStorage({ usedMb: (estimate.usage ?? 0) / 1_048_576, persisted });
    })();
  }, []);

  function save(patch: Parameters<typeof updateSettings>[0]): Promise<boolean> {
    setSaveError(null);
    return updateSettings(patch).then(
      () => true,
      (e: unknown) => {
        setSaveError(e instanceof Error ? e.message : String(e));
        return false;
      },
    );
  }

  const platesValue = platesText ?? s.availablePlatesKg.map((p) => String(p).replace('.', ',')).join(' ');

  function savePlates() {
    if (platesText === null) return;
    const parsed = platesText.split(/\s+/).filter(Boolean).map(parseDecimal);
    if (parsed.length === 0 || parsed.some((p) => p === null || p <= 0)) {
      setPlatesError('Escribe los discos separados por espacios, por ejemplo: 25 20 10 5 2,5');
      return;
    }
    setPlatesError(null);
    const unique = [...new Set(parsed as number[])].sort((a, b) => b - a);
    void save({ availablePlatesKg: unique }).then((ok) => {
      if (ok) setPlatesText(null);
    });
  }

  return (
    <>
      <header className="page-header">
        <h1>Ajustes</h1>
      </header>
      <div className="field">
        <span>Unidad de peso</span>
        <select
          className="select"
          aria-label="Unidad de peso"
          value={s.unit}
          onChange={(e) => void save({ unit: e.target.value as Settings['unit'] })}
        >
          <option value="kg">Kilogramos (kg)</option>
          <option value="lb">Libras (lb)</option>
        </select>
      </div>
      <div className="grid-2">
        <div className="field">
          <span>Descanso por defecto (s)</span>
          <NumberInput
            integer
            label="Descanso por defecto (s)"
            value={s.defaultRestSec}
            isValid={(n) => n <= 900}
            onCommit={(n) => void save({ defaultRestSec: n })}
          />
        </div>
        <div className="field">
          <span>Incremento por defecto (kg)</span>
          <NumberInput
            label="Incremento por defecto (kg)"
            value={s.defaultIncrementKg}
            isValid={(n) => n <= 50}
            onCommit={(n) => void save({ defaultIncrementKg: n })}
          />
        </div>
      </div>
      <div className="field">
        <span>Peso de la barra (kg)</span>
        <NumberInput label="Peso de la barra (kg)" value={s.barKg} isValid={(n) => n <= 50} onCommit={(n) => void save({ barKg: n })} />
      </div>
      <div className="field">
        <span>Discos disponibles (kg)</span>
        <input
          className={`input ${platesError ? 'invalid' : ''}`}
          aria-label="Discos disponibles (kg)"
          inputMode="decimal"
          value={platesValue}
          onChange={(e) => setPlatesText(e.target.value)}
          onBlur={savePlates}
        />
      </div>
      {saveError && (
        <p role="alert" className="btn-danger">
          {saveError}
        </p>
      )}
      {platesError && (
        <p role="alert" className="btn-danger">
          {platesError}
        </p>
      )}
      <label className="row" style={{ minHeight: 44 }}>
        <input type="checkbox" checked={s.vibration} onChange={(e) => void save({ vibration: e.target.checked })} />
        Vibrar al terminar el descanso
      </label>
      <p className="muted small">Los pesos se guardan siempre en kg; cambiar la unidad solo cambia cómo se muestran.</p>
      {storage && (
        <p className="muted small">
          Espacio usado: {storage.usedMb.toFixed(1)} MB · Protección contra borrado automático:{' '}
          {storage.persisted ? 'activada' : 'no disponible'}
        </p>
      )}
    </>
  );
}
