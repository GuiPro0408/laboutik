import { useEffect, useRef, useState } from 'react';
import { sayDay, type Day, type Locale } from '../lib/days';
import { readPrice, rupees, writePrice } from '../lib/money';
import { nameOf } from '../lib/product-words';
import type { Received } from '../lib/shop';
import { MAX, type Product } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { untilDay, type Until } from '../lib/until';
import { Calendar } from '../ui/calendar';
import { Picture } from '../ui/picture';
import { Select } from '../ui/select';
import { selectAll } from '../ui/select-all';

/** `until`: null while nobody has said it. */
type Line = { n: string; cost: string; until: Until | null; other: Day | null };
export type DeliveryLines = Record<string, Line>;

/** The supplier is at the door: what was ordered is already written, and only the differences are corrected. */
export function DeliveryForm({
  products,
  today,
  locale,
  texts,
  draft,
  onDraft,
  onDeliver,
  onCancel,
}: {
  products: Product[];
  today: Day;
  locale: Locale;
  texts: Texts;
  /** What had been counted before the window was closed. */
  draft: DeliveryLines | undefined;
  onDraft: (lines: DeliveryLines) => void;
  onDeliver: (lines: Received[]) => void;
  onCancel: () => void;
}) {
  const words = texts.delivery;
  const lines: DeliveryLines = Object.fromEntries(
    products.map((product) => [
      product.code,
      draft?.[product.code] ?? {
        n: String(product.ordered!.n),
        cost: writePrice(product.cost, locale),
        // A date is printed on the packets: it is asked, never guessed.
        until: product.isDated ? null : 'none',
        other: null,
      },
    ]),
  );
  const [isChecked, setIsChecked] = useState(false);
  const set = (code: string, change: Partial<Line>) => onDraft({ ...lines, [code]: { ...lines[code]!, ...change } });
  const start = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    start.current?.focus({ preventScroll: true });
    start.current?.scrollIntoView({ block: 'center' });
  }, []);
  const keeps = (['none', 'week', 'month', 'quarter', 'year', 'other'] as const).map((value) => ({
    value,
    label: value === 'none' ? texts.scanner.noDate : texts.scanner[value],
  }));
  const isWithoutDate = ({ n, until, other }: Line) => Number(n) > 0 && (until === null || (until === 'other' && !other));
  const isCount = (n: string) => /^\d+$/.test(n);
  const isWrong = ({ n, cost }: Line) => !isCount(n) || readPrice(cost) === 'wrong';
  const all = Object.values(lines);
  const undated = products.filter(({ code }) => isWithoutDate(lines[code]!)).map((product) => nameOf(product, texts));

  return (
    <form
      className="delivery"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (undated.length || all.some(isWrong)) return setIsChecked(true);
        onDeliver(
          products.map(({ code }) => {
            const { n, cost, until, other } = lines[code]!;
            return {
              code,
              n: Math.min(MAX, Number(n)),
              until: until && untilDay(until, today, other ?? ''),
              cost: readPrice(cost) as number | null,
            };
          }),
        );
      }}
    >
      <p ref={start} tabIndex={-1}>
        {words.check(products.some(({ isDated }) => isDated))}
      </p>
      <ul>
        {products.map((product) => {
          const name = nameOf(product, texts);
          const line = lines[product.code]!;
          const cost = readPrice(line.cost);
          const day = line.until && untilDay(line.until, today, line.other ?? '');
          return (
            <li key={product.code}>
              <Picture of={product} locale={locale} />
              <b>
                {name}
                {day && <small>{texts.product.expires(sayDay(day, locale))}</small>}
              </b>
              <label>
                <span>{words.n}</span>
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label={`${words.n}: ${name}`}
                  value={line.n}
                  aria-invalid={isChecked && !isCount(line.n)}
                  onFocus={selectAll}
                  onChange={(event) => set(product.code, { n: event.target.value.replace(/[^\d.,]/g, '').slice(0, 5) })}
                />
              </label>
              <label>
                <span>{words.cost}</span>
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={12}
                  aria-label={`${words.cost}: ${name}`}
                  value={line.cost}
                  aria-invalid={isChecked && cost === 'wrong'}
                  onFocus={selectAll}
                  onChange={(event) => set(product.code, { cost: event.target.value })}
                />
              </label>
              <Select
                label={words.until}
                about={name}
                placeholder={words.chooseDate}
                isWrong={isChecked && isWithoutDate(line)}
                value={line.until}
                options={keeps}
                onChange={(until) => set(product.code, { until: until as Until })}
              />
              {line.until === 'other' && (
                <Calendar
                  label={`${texts.scanner.other}: ${name}`}
                  value={line.other}
                  from={today}
                  locale={locale}
                  texts={texts}
                  onChange={(other) => set(product.code, { other })}
                />
              )}
              {typeof cost === 'number' && product.price !== null && cost >= product.price && (
                <small className="urgent">{words.tooDear(rupees(product.price, locale))}</small>
              )}
            </li>
          );
        })}
      </ul>
      {isChecked && all.some(isWrong) && (
        <p className="urgent" role="alert">
          {words.wrong}
        </p>
      )}
      {isChecked && undated.length > 0 && (
        <p className="urgent" role="alert">
          {words.needsDate(undated.join(', '))}
        </p>
      )}
      <div className="form-end">
        <button type="submit" className="button">
          {words.put}
        </button>
        <button type="button" className="button second" onClick={onCancel}>
          {texts.product.cancel}
        </button>
      </div>
    </form>
  );
}
