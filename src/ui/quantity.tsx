import { useState } from 'react';
import { selectAll } from './select-all';

const isWhole = (typed: string) => /^\d+$/.test(typed);

/** A number of items. "2,5" is not one: it is shown as typed, and never becomes 25. */
export function Quantity({ value, label, onChange }: { value: number; label: string; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      aria-invalid={draft !== null && draft !== '' && !isWhole(draft)}
      maxLength={6}
      value={draft ?? value}
      onFocus={selectAll}
      onChange={(event) => {
        setDraft(event.target.value);
        if (isWhole(event.target.value)) onChange(Number(event.target.value));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
