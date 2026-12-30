import { useRef, useState, type KeyboardEvent } from 'react';
import { sayFullDay, shortDay, shortWeekday, type Day, type Locale } from '../lib/days';
import { roundRupees } from '../lib/money';
import { roundTop } from '../lib/report';
import type { Tally } from '../lib/shop';
import type { Texts } from '../lib/texts';

type Bar = Tally & { day: Day };

/**
 * One bar for each day, as tall as what it brought in. When nothing has a price, the bars count the
 * items instead. A day says its numbers when it is pointed at, touched, or reached with the arrows.
 */
export function SalesChart({
  bars,
  today,
  isTodayOnly,
  locale,
  texts,
}: {
  bars: Bar[];
  today: Day;
  isTodayOnly: boolean;
  locale: Locale;
  texts: Texts;
}) {
  const words = texts.sales;
  const [picked, setPicked] = useState<Day | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const hasMoney = bars.some(({ money }) => money > 0);
  const valueOf = (bar: Bar) => (hasMoney ? bar.money : bar.sold * 100);
  // Without "Rs": the sentence above has said it.
  const sayScale = (value: number) => roundRupees(value, locale).slice(3);
  const top = roundTop(Math.max(...bars.map(valueOf)));
  const best = bars.reduce((a, b) => (valueOf(b) > valueOf(a) ? b : a));
  const shown = bars.find(({ day }) => day === picked);
  const sayBar = (bar: Bar) => words.bar(sayFullDay(bar.day, locale), roundRupees(bar.money, locale), bar.sold);

  const walk = (event: KeyboardEvent) => {
    const at = bars.findIndex(({ day }) => day === (picked ?? today));
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: bars.length - 1 }[event.key];
    const bar = next === undefined ? undefined : bars[next];
    if (!bar) return;
    event.preventDefault();
    setPicked(bar.day);
    plot.current?.querySelector<HTMLElement>(`[data-day="${bar.day}"]`)?.focus();
  };

  return (
    <figure className="chart" data-days={bars.length}>
      <figcaption className="only-heard">{words.chart}</figcaption>
      <div
        className="plot"
        ref={plot}
        role="group"
        aria-label={words.chart}
        onKeyDown={walk}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setPicked(null)}
      >
        <span className="scale" aria-hidden="true">
          <span>{sayScale(top)}</span>
        </span>
        <span className="scale half" aria-hidden="true">
          <span>{sayScale(top / 2)}</span>
        </span>
        {bars.map((bar, i) => {
          const isLabelled = bars.length <= 7 || (bars.length - 1 - i) % 7 === 0;
          return (
            <button
              key={bar.day}
              type="button"
              data-day={bar.day}
              data-quiet={(isTodayOnly && bar.day !== today) || undefined}
              tabIndex={bar.day === (picked ?? today) ? 0 : -1}
              aria-label={sayBar(bar)}
              aria-pressed={bar.day === picked}
              onClick={() => setPicked(bar.day)}
              onFocus={(event) => event.target.matches(':focus-visible') && setPicked(bar.day)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setPicked(bar.day)}
            >
              <i style={{ height: `${(valueOf(bar) / top) * 100}%` }} />
              {isLabelled && (
                <small aria-hidden="true">{bars.length <= 7 ? shortWeekday(bar.day, locale) : shortDay(bar.day, locale)}</small>
              )}
            </button>
          );
        })}
      </div>
      <p className="chart-says">
        {shown
          ? sayBar(shown)
          : best.sold > 0 && hasMoney
            ? words.bestDay(sayFullDay(best.day, locale), roundRupees(best.money, locale))
            : '\u00a0'}
      </p>
    </figure>
  );
}
