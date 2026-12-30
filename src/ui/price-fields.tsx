import type { Locale } from '../lib/days';
import { readPrice, rupees, writePrice, type Cents } from '../lib/money';
import type { Texts } from '../lib/texts';
import { selectAll } from './select-all';

/** What is being typed in the two fields. */
export type Prices = { price: string; cost: string };
export const pricesOf = (product: { price: Cents | null; cost: Cents | null }, locale: Locale): Prices => ({
  price: writePrice(product.price, locale),
  cost: writePrice(product.cost, locale),
});
/** Null when one of them cannot be read. */
export function readPrices({ price, cost }: Prices): { price: Cents | null; cost: Cents | null } | null {
  const read = { price: readPrice(price), cost: readPrice(cost) };
  return read.price === 'wrong' || read.cost === 'wrong' ? null : (read as { price: Cents | null; cost: Cents | null });
}

/** Two prices, side by side. Both may stay empty. */
export function PriceFields({
  id,
  prices,
  only,
  isChecked,
  locale,
  texts,
  onChange,
}: {
  id: string;
  /** The other one is known, and does not change. */
  only?: 'cost';
  prices: Prices;
  /** Once the form has been sent: nobody is told they are wrong while typing. */
  isChecked: boolean;
  locale: Locale;
  texts: Texts;
  onChange: (prices: Prices) => void;
}) {
  const words = texts.prices;
  const isWrong = isChecked && !readPrices(prices);
  const read = readPrices(prices);
  const isTooDear = read?.price != null && read.cost !== null && read.cost >= read.price;
  return (
    <div className="prices">
      {(only ? [only] : (['price', 'cost'] as const)).map((which) => (
        <label key={which} className="field">
          <span>{words[which]}</span>
          <span className="price">
            <span aria-hidden="true">Rs</span>
            <input
              id={`${id}-${which}`}
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              value={prices[which]}
              onFocus={selectAll}
              aria-invalid={isChecked && readPrice(prices[which]) === 'wrong'}
              aria-describedby={isWrong ? `${id}-wrong` : undefined}
              onChange={(event) => onChange({ ...prices, [which]: event.target.value })}
            />
          </span>
        </label>
      ))}
      {isTooDear && <small className="urgent">{texts.delivery.tooDear(rupees(read.price!, locale))}</small>}
      {isWrong && (
        <small id={`${id}-wrong`} className="urgent" role="alert">
          {words.wrong}
        </small>
      )}
    </div>
  );
}
