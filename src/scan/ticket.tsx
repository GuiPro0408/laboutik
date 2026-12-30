import { useRef, useState } from 'react';
import type { Day, Locale } from '../lib/days';
import { readPrice, rupees, writePrice, type Cents } from '../lib/money';
import { nameOf } from '../lib/product-words';
import { count, countPast, isLow, type Product } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Gauge } from '../ui/gauge';
import { Picture } from '../ui/picture';
import { selectAll } from '../ui/select-all';

/** `price`: agreed with this customer only. */
export type Taken = { product: Product; n: number; price: Cents | null };

/** The notes that people hand over, in rupees. A smaller one is as quick to type. */
const NOTES = [100, 200, 500, 1000, 2000].map((note) => note * 100);

/** What this customer takes, what they owe, and the change to give back. Nothing is sold until the sale is finished. */
export function Ticket({
  lines,
  today,
  locale,
  texts,
  latest,
  given,
  onGiven,
  onMore,
  onLess,
  onPrice,
  onKeepPrice,
  onFinish,
}: {
  lines: Taken[];
  today: Day;
  locale: Locale;
  texts: Texts;
  /** The last item read, whose bars are seen fading. */
  latest: { code: string; before: number; id: number } | null;
  given: string;
  onGiven: (given: string) => void;
  onMore: (code: string) => void;
  onLess: (code: string) => void;
  onPrice: (code: string, price: Cents) => void;
  onKeepPrice: (code: string) => void;
  /** `change`: what to give back, when the customer has given something. */
  onFinish: (total: Cents, change: Cents | null) => void;
}) {
  const words = texts.ticket;
  /** The prices being typed, by code: those that were missing, and those that are being corrected. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isChecked, setIsChecked] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const sum = useRef<HTMLParagraphElement>(null);
  const priceOf = ({ product, price }: Taken) => price ?? product.price;
  const isMissing = lines.some((line) => line.n > 0 && priceOf(line) === null);
  const total = lines.reduce((all, line) => all + (priceOf(line) ?? 0) * line.n, 0);
  const paid = readPrice(given);
  const change = typeof paid === 'number' && !isMissing ? paid - total : null;
  const notes = NOTES.filter((note) => note > total).slice(0, 3);

  /** True when what was typed is a price. Leaving the field is enough: nobody loses a price for a button not pressed. */
  const keep = (code: string): Cents | null => {
    const price = readPrice(drafts[code] ?? '');
    if (typeof price !== 'number') return null;
    onPrice(code, price);
    setDrafts(({ [code]: _done, ...others }) => others);
    return price;
  };

  return (
    <div className="ticket">
      <ul className="ticket-lines" ref={list}>
        {lines.map((line) => {
          const { product, n } = line;
          const { code } = product;
          const name = nameOf(product, texts);
          const price = priceOf(line);
          const isAsking = price === null || drafts[code] !== undefined;
          const past = countPast(product, today);
          return (
            <li key={code} data-none={n === 0 || undefined}>
              <Picture of={product} locale={locale} />
              <span className="ticket-name">
                {name}
                {!isAsking && (
                  <button
                    type="button"
                    className="quiet"
                    aria-label={words.changePrice(name, rupees(price, locale))}
                    onClick={() => setDrafts({ ...drafts, [code]: writePrice(price, locale) })}
                  >
                    {rupees(price, locale)}
                  </button>
                )}
              </span>
              <span className="ticket-count">
                <button type="button" aria-label={words.less(name)} aria-disabled={n === 0} onClick={() => n > 0 && onLess(code)}>
                  −
                </button>
                <output>{n}</output>
                <button type="button" aria-label={words.more(name)} onClick={() => onMore(code)}>
                  +
                </button>
              </span>
              {isAsking ? (
                <form
                  className="ask-price"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (keep(code) === null) return setIsChecked(true);
                    sum.current?.focus({ preventScroll: true });
                  }}
                >
                  <span className="price">
                    <span aria-hidden="true">Rs</span>
                    <input
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={12}
                      autoFocus
                      placeholder={words.price}
                      aria-label={words.priceOf(name)}
                      aria-invalid={isChecked && typeof readPrice(drafts[code] ?? '') !== 'number'}
                      value={drafts[code] ?? ''}
                      onFocus={(event) => {
                        selectAll(event);
                        // Not under the total, which stays at the bottom.
                        event.target.scrollIntoView({ block: 'center' });
                      }}
                      onChange={(event) => setDrafts({ ...drafts, [code]: event.target.value })}
                      onBlur={() => {
                        if (keep(code) === null && price !== null) setDrafts(({ [code]: _dropped, ...others }) => others);
                      }}
                    />
                  </span>
                  <button type="submit" className="button second">
                    OK
                  </button>
                </form>
              ) : (
                <b>{rupees(price * n, locale)}</b>
              )}
              {line.price !== null && !isAsking && (
                <p className="ticket-note">
                  {words.onlyThem}{' '}
                  <button type="button" className="quiet" onClick={() => onKeepPrice(code)}>
                    {words.forAll}
                  </button>
                </p>
              )}
              {past > 0 && <p className="ticket-note urgent">{words.expired(past)}</p>}
              {latest?.code === code && !isAsking && (
                <Gauge
                  key={latest.id}
                  code={code}
                  from={latest.before}
                  level={Math.min(1, Math.max(0, (count(product) - n) / product.shelf))}
                  isLow={isLow(product, today)}
                />
              )}
            </li>
          );
        })}
      </ul>

      <div className="ticket-foot">
        <p className="ticket-total" role="status" ref={sum} tabIndex={-1}>
          {words.total}{' '}
          <b>
            {rupees(total, locale)}
            {isMissing && '\u00a0+\u00a0?'}
          </b>
        </p>
        <div className="ticket-paid">
          <label className="field">
            <span>{words.given}</span>
            <span className="price">
              <span aria-hidden="true">Rs</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                placeholder={words.received}
                value={given}
                aria-invalid={paid === 'wrong'}
                onFocus={selectAll}
                onChange={(event) => onGiven(event.target.value)}
              />
            </span>
          </label>
          {!isMissing && paid === null && (
            <div className="notes">
              {notes.map((note) => (
                <button
                  key={note}
                  type="button"
                  aria-label={words.note(rupees(note, locale))}
                  onClick={() => onGiven(writePrice(note, locale))}
                >
                  {note / 100}
                </button>
              ))}
            </div>
          )}
          <p role="status" className={isMissing || (change !== null && change < 0) ? 'urgent' : undefined}>
            {isMissing
              ? words.priceFirst
              : change !== null && (
                  <>
                    {change < 0 ? words.missing : words.change} <b>{rupees(Math.abs(change), locale)}</b>
                  </>
                )}
          </p>
        </div>
        <button
          type="button"
          className="button"
          onClick={() => {
            if (!isMissing) return onFinish(total, change);
            // Nobody leaves with something that has no price: it would be sold for nothing.
            setIsChecked(true);
            list.current?.querySelector<HTMLElement>('.ask-price input')?.focus();
          }}
        >
          {words.next}
        </button>
      </div>
    </div>
  );
}
