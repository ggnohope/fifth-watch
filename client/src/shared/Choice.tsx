import { useId, type ReactNode } from 'react';

/** One of a few, as a row of paper tabs. Native radio buttons underneath, so arrow keys and screen readers work. */
export function Choice<T extends string | number>({ label, value, options, onChange, disabled, hideLabel }: {
  label: string;
  value: T;
  options: { value: T; text: ReactNode }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  hideLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="choice" disabled={disabled}>
      <legend className={hideLabel ? 'sr-only' : undefined}>{label}</legend>
      <div className="choice-row">
        {options.map((o) => (
          <label key={o.value} className={o.value === value ? 'on' : undefined}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
