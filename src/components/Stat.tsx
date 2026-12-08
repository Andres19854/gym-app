import { Icon, type IconName } from './Icon';

type Tone = 'accent' | 'gold' | 'success' | 'neutral';

// Separa la unidad del número («2240 kg» → «2240» grande + «kg» pequeño) sin cambiar el texto resultante.
function ValueText({ value }: { value: string }) {
  const m = /^(.*\S) (kg|lb)$/.exec(value);
  if (!m) return <>{value}</>;
  return (
    <>
      {m[1]}
      <span className="stat-unit"> {m[2]}</span>
    </>
  );
}

export function Stat({ icon, tone = 'neutral', value, label, valueLabel }: { icon: IconName; tone?: Tone; value: string | number; label: string; valueLabel: string }) {
  const text = String(value);
  return (
    <div className="stat">
      <div className={`stat-icon ${tone === 'neutral' ? '' : `is-${tone}`}`} aria-hidden="true">
        <Icon name={icon} size={16} />
      </div>
      <div className={`stat-value ${text.length > 7 ? 'is-long' : ''}`} aria-label={valueLabel}>
        <ValueText value={text} />
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
