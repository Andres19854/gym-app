import { useEffect, useState } from 'react';
import { ErrorAlert } from '../../components/Feedback';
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
      <h2 className="section-title">Unidades</h2>
      <div className="card">
        <div className="field" style={{ marginBottom: 0 }}>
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
          <span className="field-hint">Los pesos se guardan siempre en kg; cambiar la unidad solo cambia cómo se muestran.</span>
        </div>
      </div>
      <h2 className="section-title">Rutinas nuevas</h2>
      <div className="card">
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
        <p className="field-hint" style={{ margin: 0 }}>
          Descanso: segundos entre series. Incremento: cuánto peso subir cuando completas todas las repeticiones.
        </p>
      </div>
      <h2 className="section-title">Barra y discos</h2>
      <div className="card">
        <div className="field">
          <span>Peso de la barra (kg)</span>
          <NumberInput label="Peso de la barra (kg)" value={s.barKg} isValid={(n) => n <= 50} onCommit={(n) => void save({ barKg: n })} />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <span>Discos disponibles (kg)</span>
          <input
            className={`input ${platesError ? 'invalid' : ''}`}
            aria-label="Discos disponibles (kg)"
            inputMode="decimal"
            value={platesValue}
            onChange={(e) => setPlatesText(e.target.value)}
            onBlur={savePlates}
          />
          <span className="field-hint">Los discos que hay en tu gimnasio, separados por espacios. Se usan en la calculadora.</span>
        </div>
      </div>
      {saveError && <ErrorAlert>{saveError}</ErrorAlert>}
      {platesError && <ErrorAlert>{platesError}</ErrorAlert>}
      <h2 className="section-title">Descanso</h2>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        <label className="toggle-row">
          <input type="checkbox" checked={s.vibration} onChange={(e) => void save({ vibration: e.target.checked })} />
          Vibrar al terminar el descanso
        </label>
      </div>
      {storage && (
        <p className="muted small mt-4">
          Espacio usado: {storage.usedMb.toFixed(1)} MB · Protección contra borrado automático:{' '}
          {storage.persisted ? 'activada' : 'no disponible'}
        </p>
      )}
    </>
  );
}
