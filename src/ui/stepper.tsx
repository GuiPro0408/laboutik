import { useState } from 'react';
import { selectAll } from './select-all';

/** A number between two big buttons. It can be typed too: nobody presses + forty-eight times. */
export function Stepper({
  value,
  label,
  note,
  less,
  more,
  lessShort,
  moreShort,
  min = 0,
  max,
  onChange,
}: {
  value: number;
  label: string;
  note?: string;
  less: string;
  more: string;
  /** What each button does, under it, when it is more than a number that changes. */
  lessShort?: string;
  moreShort?: string;
  min?: number;
  max: number;
  /** `isTyped`: written in the field, and not one press more or less. */
  onChange: (value: number, isTyped: boolean) => void;
}) {
  /** What is being typed, which may be nothing yet. */
  const [draft, setDraft] = useState<string | null>(null);
  const finish = () => {
    if (draft === null) return;
    const typed = Number(draft);
    setDraft(null);
    // "2,5" is not a number of items: the shelf keeps the one it had.
    if (/^\d+$/.test(draft) && typed !== value) onChange(Math.min(max, Math.max(min, typed)), true);
  };
  const step = (by: 1 | -1) => {
    const next = Math.min(max, Math.max(min, value + by));
    if (next !== value) onChange(next, false);
  };

  return (
    <div className="stepper">
      <span>
        <button type="button" aria-label={less} aria-disabled={value <= min} onClick={() => step(-1)}>
          −
        </button>
        {lessShort && <small aria-hidden="true">{lessShort}</small>}
      </span>
      <div>
        <input
          inputMode="numeric"
          autoComplete="off"
          aria-label={label}
          aria-invalid={draft !== null && /[.,]/.test(draft)}
          value={draft ?? value}
          onFocus={selectAll}
          onChange={(event) => setDraft(event.target.value.replace(/[^\d.,]/g, '').slice(0, String(max).length))}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && draft !== null) {
              event.preventDefault();
              finish();
            }
          }}
        />
        {note && <small>{note}</small>}
        <span className="only-heard" role="status">
          {value}
        </span>
      </div>
      <span>
        <button type="button" aria-label={more} aria-disabled={value >= max} onClick={() => step(1)}>
          +
        </button>
        {moreShort && <small aria-hidden="true">{moreShort}</small>}
      </span>
    </div>
  );
}
