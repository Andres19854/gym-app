import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Hint } from '../../components/Feedback';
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
      <Hint>Escribe el peso total que quieres levantar, barra incluida, y te decimos qué discos poner en cada lado.</Hint>
      <div className="field plates-total">
        <span>Peso total ({unit})</span>
        <NumberInput
          label="Peso total"
          value={toDisplay(totalKg, unit)}
          isValid={(n) => n <= 1000}
          onCommit={(n) => setTotalKg(fromDisplay(n, unit))}
        />
      </div>
      <div className="card plates-card">
        <div className="plates-legend">
          <span>
            Barra de <strong>{formatWeight(settings.barKg, unit)}</strong>
          </span>
          <span>Discos en cada lado:</span>
        </div>
        <div className="barbell" aria-hidden="true">
          <span className="barbell-shaft" />
          <span className="barbell-collar" />
          <span className="barbell-plates">
            {result.perSide.map((p, i) => (
              <span key={i} className={`plate ${plateClass(p)}`} />
            ))}
          </span>
          <span className="barbell-sleeve" />
        </div>
        {result.perSide.length === 0 ? (
          <p>Solo la barra.</p>
        ) : (
          <div className="plates plates-chips" aria-label="Discos por lado">
            {result.perSide.map((p, i) => (
              <span key={i} className={`plate-chip ${plateClass(p)}`}>
                {formatNumber(toDisplay(p, unit))}
              </span>
            ))}
          </div>
        )}
      </div>
      {Math.abs(result.remainderKg) > 0.001 && (
        <p className="banner banner-warning">No se puede montar exacto. El más cercano es {formatWeight(result.achievedKg, unit)}.</p>
      )}
    </>
  );
}

// Clase de color según el peso del disco en kg (colores de competición).
function plateClass(kg: number): string {
  const known: Record<number, string> = { 25: 'p-25', 20: 'p-20', 15: 'p-15', 10: 'p-10', 5: 'p-5', 2.5: 'p-2-5', 1.25: 'p-1-25' };
  return known[kg] ?? (kg > 25 ? 'p-25' : kg < 1.25 ? 'p-small' : '');
}
