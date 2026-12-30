import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { addDays, addMonths, sayDay, sayFullDay, type Day, type Locale } from '../lib/days';
import { monthDays, monthOf, moveMonth, sayMonth, weekLetters } from '../lib/month';
import type { Texts } from '../lib/texts';
import { ChevronIcon } from './icons';

/**
 * One day to choose, from today on. The field of the browser writes 03/14/2027 for many people here:
 * a page of a calendar cannot be misread.
 */
export function Calendar({
  value,
  from,
  label,
  locale,
  texts,
  onChange,
}: {
  /** Null when nothing is chosen yet: the calendar opens on this month. */
  value: Day | null;
  from: Day;
  label: string;
  locale: Locale;
  texts: Texts;
  onChange: (day: Day) => void;
}) {
  const [month, setMonth] = useState(monthOf(value ?? from));
  /** Where the arrows are. */
  const [reached, setReached] = useState(value ?? from);
  const grid = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  // On a small phone, it would open below the edge, and nothing would seem to happen.
  useEffect(() => {
    page.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const { blanks, days } = monthDays(month);
  const words = texts.calendar;
  const stop = monthOf(reached) === month && reached >= from ? reached : days.find((day) => day >= from);

  const turn = (by: number) => setMonth(moveMonth(month, by));
  const walk = (event: KeyboardEvent) => {
    const day = (event.target as HTMLElement).dataset.day;
    if (!day) return;
    const next = {
      ArrowLeft: addDays(day, -1),
      ArrowRight: addDays(day, 1),
      ArrowUp: addDays(day, -7),
      ArrowDown: addDays(day, 7),
      PageUp: addMonths(day, -1),
      PageDown: addMonths(day, 1),
      Home: days[0],
      End: days.at(-1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    const allowed = next < from ? from : next;
    flushSync(() => {
      setReached(allowed);
      setMonth(monthOf(allowed));
    });
    grid.current?.querySelector<HTMLElement>(`[data-day="${allowed}"]`)?.focus();
  };

  return (
    <div className="calendar" role="group" aria-label={label} ref={page}>
      <div className="calendar-top">
        <button
          type="button"
          aria-label={words.before}
          aria-disabled={month <= monthOf(from)}
          onClick={() => month > monthOf(from) && turn(-1)}
        >
          <ChevronIcon />
        </button>
        <p aria-live="polite">{sayMonth(month, locale)}</p>
        <button type="button" aria-label={words.after} onClick={() => turn(1)}>
          <ChevronIcon />
        </button>
      </div>
      <div className="calendar-week" aria-hidden="true">
        {weekLetters(locale).map(({ letter, name }) => (
          <span key={name}>{letter}</span>
        ))}
      </div>
      <div className="calendar-days" ref={grid} onKeyDown={walk}>
        {days.map((day, i) => (
          <button
            key={day}
            type="button"
            data-day={day}
            data-column={i === 0 ? blanks + 1 : undefined}
            aria-label={`${sayFullDay(day, locale)} ${day.slice(0, 4)}`}
            aria-pressed={day === value}
            disabled={day < from}
            tabIndex={day === stop ? 0 : -1}
            onClick={() => {
              setReached(day);
              onChange(day);
            }}
          >
            {sayDay(day, 'en').split(' ')[0]}
          </button>
        ))}
      </div>
    </div>
  );
}
