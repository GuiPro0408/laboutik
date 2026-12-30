import { useId, useRef, useState } from 'react';
import { addMonths, sayDay, type Day, type Locale } from '../lib/days';
import type { Lot } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Calendar } from '../ui/calendar';
import { ChevronIcon } from '../ui/icons';

/** The new date of each group of packets, found by the date it had. */
export type NewDates = Map<Day | null, Day | null>;

/** The packets on the shelf, by date. One date is opened at a time, on a page of a calendar. */
export function PacketDates({
  lots,
  dates,
  today,
  locale,
  texts,
  onChange,
}: {
  lots: Lot[];
  dates: NewDates;
  today: Day;
  locale: Locale;
  texts: Texts;
  onChange: (dates: NewDates) => void;
}) {
  const id = useId();
  const words = texts.product;
  // Two deliveries of the same date, paid two prices, are one date.
  const byDate = [...new Set(lots.map(({ until }) => until))].map((until) => ({
    until,
    n: lots.reduce((all, lot) => all + (lot.until === until ? lot.n : 0), 0),
  }));
  const [opened, setOpened] = useState<Day | null | undefined>(undefined);
  const buttons = useRef(new Map<Day | null, HTMLButtonElement>());
  const set = (from: Day | null, to: Day | null) => {
    onChange(new Map(dates).set(from, to));
    setOpened(undefined);
    buttons.current.get(from)?.focus();
  };

  return (
    <div className="field packet-dates" role="group" aria-labelledby={id}>
      <span id={id}>{words.dates}</span>
      {byDate.map(({ n, until }) => {
        const day = dates.has(until) ? dates.get(until)! : until;
        const isOpen = opened === until;
        // A date read wrong may already be behind us.
        const lastMonth = addMonths(today, -1);
        const from = day === null ? today : day < lastMonth ? day : lastMonth;
        return (
          <div
            key={until ?? 'none'}
            className="packet-date"
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !isOpen) return;
              // The calendar closes, and not the window around it.
              event.preventDefault();
              event.stopPropagation();
              setOpened(undefined);
              buttons.current.get(until)?.focus();
            }}
          >
            <div className="select">
              <button
                ref={(button) => {
                  if (button) buttons.current.set(until, button);
                  else buttons.current.delete(until);
                }}
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpened(isOpen ? undefined : until)}
              >
                <span className={day !== null && day < today ? 'urgent' : undefined}>
                  {day === null ? texts.scanner.noDate : sayDay(day, locale, true)}
                  <small>{words.items(n)}</small>
                </span>
                <ChevronIcon />
              </button>
            </div>
            {isOpen && (
              <>
                <Calendar label={words.items(n)} value={day} from={from} locale={locale} texts={texts} onChange={(to) => set(until, to)} />
                {day !== null && (
                  <button type="button" className="quiet" onClick={() => set(until, null)}>
                    {texts.scanner.noDate}
                  </button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
