import { useId } from 'react';

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

interface Props<T extends string> {
  legend: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Control segmentado accesible: radios nativos (flechas del teclado incluidas) con aspecto de pastillas. */
export function SegmentedControl<T extends string>({ legend, options, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="visually-hidden">{legend}</legend>
      {options.map((o) => (
        <label key={o.id} className={o.id === value ? 'segment active' : 'segment'}>
          <input className="visually-hidden" type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
