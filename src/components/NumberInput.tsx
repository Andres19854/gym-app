import { useState } from 'react';
import { parseDecimal } from '../domain/validation';

interface Props {
  value: number | undefined;
  onCommit: (value: number) => void;
  label: string;
  isValid?: (n: number) => boolean;
  integer?: boolean;
  className?: string;
  placeholder?: string;
}

const toText = (v: number | undefined): string => (v === undefined ? '' : String(v).replace('.', ','));

export function NumberInput({ value, onCommit, label, isValid = () => true, integer = false, className = '', placeholder }: Props) {
  const shown = toText(value);
  const [text, setText] = useState(shown);
  const [invalid, setInvalid] = useState(false);
  const [lastShown, setLastShown] = useState(shown);

  // Resincroniza con el valor externo durante el render (no en un efecto): un efecto también corre tras el
  // montaje y pisaba lo tecleado si el usuario editaba antes de que se ejecutara.
  if (shown !== lastShown) {
    setLastShown(shown);
    setText(shown);
    setInvalid(false);
  }

  function commit() {
    const n = parseDecimal(text);
    if (n === null || (integer && !Number.isInteger(n)) || !isValid(n)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (n !== value) onCommit(n);
  }

  return (
    <input
      className={`input input-num ${invalid ? 'invalid' : ''} ${className}`}
      aria-label={label}
      aria-invalid={invalid}
      inputMode={integer ? 'numeric' : 'decimal'}
      value={text}
      placeholder={placeholder}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}
