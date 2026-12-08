import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { NumberInput } from '../../components/NumberInput';
import { useSettings } from '../../db/settings';
import { calculatePlates } from '../../domain/plates';
import { formatNumber, formatWeight, fromDisplay, toDisplay } from '../../domain/units';

export function PlatesPage() {
  const settings = useSettings();
  const [params] = useSearchParams();
  const [totalKg, setTotalKg] = useState(() => {
    const kg = Number(params.get('kg'));
    return Number.isFinite(kg) && kg > 0 && kg <= 1000 ? kg : 60;
  });
  const unit = settings.unit;
  const result = calculatePlates(totalKg, settings.barKg, settings.availablePlatesKg);

  return (
    <>
      <header className="page-header">
        <h1>Calculadora de discos</h1>
      </header>
      <div className="field">
        <span>Peso total ({unit})</span>
        <NumberInput
          label="Peso total"
          value={toDisplay(totalKg, unit)}
          isValid={(n) => n <= 1000}
          onCommit={(n) => setTotalKg(fromDisplay(n, unit))}
        />
      </div>
      <p className="muted">Barra de {formatWeight(settings.barKg, unit)}. Discos en cada lado:</p>
      {result.perSide.length === 0 ? (
        <p>Solo la barra.</p>
      ) : (
        <div className="plates" aria-label="Discos por lado">
          {result.perSide.map((p, i) => (
            <span key={i} className="plate">
              {formatNumber(toDisplay(p, unit))}
            </span>
          ))}
        </div>
      )}
      {Math.abs(result.remainderKg) > 0.001 && (
        <p className="banner banner-warning">No se puede montar exacto. El más cercano es {formatWeight(result.achievedKg, unit)}.</p>
      )}
    </>
  );
}
