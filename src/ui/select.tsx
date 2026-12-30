import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronIcon } from './icons';

export type Option = { value: string; label: string; note?: string; picture?: ReactNode };

const GAP = 6;
const MARGIN = 12;
const HEIGHT = 416;

/** The list floats above everything, under its button, or above it when there is no room below. */
function place(button: HTMLElement, list: HTMLElement) {
  const from = button.getBoundingClientRect();
  const below = window.innerHeight - from.bottom - GAP - MARGIN;
  const above = from.top - GAP - MARGIN;
  const wanted = Math.min(list.scrollHeight + 2, HEIGHT);
  const isBelow = below >= wanted || below >= above;
  const height = Math.min(wanted, isBelow ? below : above);
  Object.assign(list.style, {
    left: `${from.left}px`,
    width: `${from.width}px`,
    maxHeight: `${height}px`,
    top: isBelow ? `${from.bottom + GAP}px` : `${from.top - GAP - height}px`,
  });
}

/**
 * A list to choose from, drawn like the rest of the shop. The keyboard works as in the list of the
 * browser: arrows, Home, End, the first letters of a name, Enter, Escape.
 */
export function Select({
  label,
  about,
  options,
  value,
  placeholder,
  isLabelHidden = false,
  isWrong = false,
  onChange,
}: {
  label: string;
  /** What it is about, for those who hear the label without seeing what is around it. */
  about?: string;
  options: Option[];
  /** Null when nothing is chosen yet: the placeholder is shown. */
  value: string | null;
  placeholder?: string;
  isLabelHidden?: boolean;
  isWrong?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const wasShown = useRef(false);
  const chosen = options.find((option) => option.value === value);

  // The browser tells that the list has opened a little later: until then, only the list itself knows.
  const isShown = () => Boolean(list.current?.matches(':popover-open'));
  const open = () => {
    setActive(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
    list.current?.showPopover();
    place(button.current!, list.current!);
    // Safari does not give the keyboard to a button that is pressed.
    button.current?.focus({ preventScroll: true });
  };
  const choose = (option: Option | undefined) => {
    list.current?.hidePopover();
    button.current?.focus({ preventScroll: true });
    if (option) onChange(option.value);
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    const follow = () => place(button.current!, list.current!);
    follow();
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    return () => {
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
    };
  }, [isOpen, options.length]);

  useEffect(() => {
    if (isOpen) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, active]);

  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    const last = options.length - 1;
    if (!isShown()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        open();
      }
      return;
    }
    const next = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[key];
    if (next !== undefined) setActive(next);
    else if (key === 'Enter' || key === ' ') choose(options[active]);
    else if (key === 'Escape') choose(undefined);
    else if (key === 'Tab') return list.current?.hidePopover();
    else if (key.length === 1) {
      const now = Date.now();
      typed.current = { text: now - typed.current.at < 700 ? typed.current.text + key : key, at: now };
      const found = options.findIndex((option) => option.label.toLowerCase().startsWith(typed.current.text.toLowerCase()));
      if (found >= 0) setActive(found);
    } else return;
    event.preventDefault();
    // The dialog around must not close with its list.
    event.stopPropagation();
  };

  return (
    <div className="select">
      <span id={`${id}label`} className={isLabelHidden ? 'only-heard' : undefined}>
        {label}
        {about && <span className="only-heard"> {about}</span>}
      </span>
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-invalid={isWrong || undefined}
        aria-expanded={isOpen}
        aria-controls={`${id}list`}
        aria-labelledby={`${id}label ${id}value`}
        aria-activedescendant={isOpen ? `${id}${active}` : undefined}
        // Pressing the button closes the list before the click arrives: without this, it would open again.
        onPointerDown={() => (wasShown.current = isShown())}
        onClick={() => {
          if (!wasShown.current) open();
          wasShown.current = false;
        }}
        onKeyDown={onKeyDown}
      >
        <span id={`${id}value`} data-empty={chosen ? undefined : ''}>
          {chosen?.label ?? placeholder}
        </span>
        <ChevronIcon />
      </button>
      <ul
        ref={list}
        id={`${id}list`}
        role="listbox"
        aria-labelledby={`${id}label`}
        popover="auto"
        onToggle={(event) => setIsOpen(event.newState === 'open')}
      >
        {options.map((option, i) => (
          // The keyboard stays on the button, which says where one is in the list.
          <li
            key={option.value}
            id={`${id}${i}`}
            role="option"
            aria-selected={option.value === value}
            data-active={i === active || undefined}
            onPointerMove={() => i !== active && setActive(i)}
            onClick={() => choose(option)}
          >
            {option.picture}
            <span>
              {option.label}
              {option.note && <small>{option.note}</small>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
