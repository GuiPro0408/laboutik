import { useEffect, useRef, useState } from 'react';
import { isOwnCode } from '../lib/codes';
import { sayDay, type Day, type Locale } from '../lib/days';
import { untilDay, type Until } from '../lib/until';
import type { Cents } from '../lib/money';
import { lookUp, productPage, type Lookup } from '../lib/lookup';
import { keepPhoto } from '../lib/photo';
import { nameOf, suppliers } from '../lib/product-words';
import { factsOf, sampleOf } from '../lib/samples';
import { count, MAX, missing, type Product, type SupplierId } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Calendar } from '../ui/calendar';
import { Choice } from '../ui/choice';
import { PhotoButton } from '../ui/photo-button';
import { Picture } from '../ui/picture';
import { PriceFields, pricesOf, readPrices, type Prices } from '../ui/price-fields';
import { Stepper } from '../ui/stepper';

export type Arrival = {
  product: Product;
  n: number;
  until: Day | null;
  cost: Cents | null;
  /** The photo of a new product, when it takes longer to come than the shopkeeper to count. */
  photo?: Promise<string | null>;
};
type Begun = { name: string; supplier: SupplierId; n: number; until: Until | null; other: Day | null; prices: Prices };
/** The form that was left before its end, by code: read again, it comes back as it was. */
const begun = new Map<string, Begun>();

/** Packets have arrived: which product, how many, and until when. */
export function ArrivalForm({
  code,
  firstName,
  product,
  today,
  locale,
  texts,
  isSale,
  pose,
  onCancel,
  onArrive,
}: {
  code: string;
  /** What the shopkeeper had typed to look for it. */
  firstName: string;
  /** Null when the shop has never seen it. */
  product: Product | null;
  today: Day;
  locale: Locale;
  texts: Texts;
  /** Found in the hands of a customer: it was on the shelf already, nothing has arrived. */
  isSale: boolean;
  onCancel: () => void;
  /** Takes the photo with the camera of the scanner, when it is on. */
  pose: (() => Promise<string | null>) | null;
  onArrive: (arrival: Arrival) => void;
}) {
  const words = texts.scanner;
  const sample = product ? null : sampleOf(code);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  /** Taken here: better than the one that may still come. */
  const [ownPhoto, setOwnPhoto] = useState<string | null>(null);
  const [isPhotoComing, setIsPhotoComing] = useState(false);
  const photoComing = useRef<Promise<string | null> | null>(null);
  const kept = begun.get(code);
  const [name, setName] = useState(kept?.name || (sample ? texts.names[sample] : firstName));
  const [isNameMissing, setIsNameMissing] = useState(false);
  const facts = factsOf(code);
  const [supplier, setSupplier] = useState<SupplierId>(kept?.supplier ?? facts?.supplier ?? suppliers[0]!);
  const [n, setN] = useState(kept?.n ?? (product ? missing(product) : isSale ? 1 : (facts?.shelf ?? 12)));
  /** Nobody guesses a date: it is printed on the packets. Only what never had one goes without asking. */
  const [until, setUntil] = useState<Until | null>(kept?.until ?? (product && !product.isDated ? 'none' : null));
  /** Empty until a day is pressed: nobody must accept a date that nobody chose. */
  const [other, setOther] = useState<Day | null>(kept?.other ?? null);
  const [prices, setPrices] = useState<Prices>(() => kept?.prices ?? pricesOf(product ?? facts ?? { price: null, cost: null }, locale));
  const [isChecked, setIsChecked] = useState(false);
  const isTyped = useRef(Boolean(kept?.name));
  useEffect(() => {
    begun.set(code, { name: isTyped.current ? name : '', supplier, n, until, other, prices });
  });
  /** Saved or cancelled: the next one with this code begins afresh. */
  const isDone = useRef(false);
  useEffect(
    () => () => {
      if (isDone.current) begun.delete(code);
    },
    [code],
  );
  const nameField = useRef<HTMLInputElement>(null);
  const isWithoutBars = isOwnCode(code);
  const isStranger = !product && !sample && !isWithoutBars;

  useEffect(() => {
    if (!isStranger) return;
    let isGone = false;
    void lookUp(code, locale).then((found) => {
      if (isGone) return;
      setLookup(found);
      if (found.kind !== 'found') return;
      // What the shopkeeper has begun to type is better than what the database says.
      if (!isTyped.current) {
        setName(found.name);
        setIsNameMissing(false);
      }
      if (!found.photo) return;
      setIsPhotoComing(true);
      photoComing.current = keepPhoto(found.photo);
      void photoComing.current.then((kept) => {
        if (isGone) return;
        setPhoto(kept);
        setIsPhotoComing(false);
      });
    });
    return () => {
      isGone = true;
    };
  }, [code, locale, isStranger]);

  const day = until && untilDay(until, today, other ?? '');
  const isDateMissing = !until || (until === 'other' && !day);

  const howMany = isSale ? words.howManyHere : words.howMany;

  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!product && !name.trim()) {
          setIsNameMissing(true);
          nameField.current?.focus();
          return;
        }
        const read = readPrices(prices);
        if (!read) {
          setIsChecked(true);
          event.currentTarget.querySelector<HTMLElement>('.prices input')?.focus();
          return;
        }
        if (isDateMissing) {
          setIsChecked(true);
          event.currentTarget.querySelector<HTMLElement>('input[name=until]')?.focus();
          return;
        }
        const isOwnName = !sample || name.trim() !== texts.names[sample];
        isDone.current = true;
        onArrive({
          n,
          until: day,
          cost: read.cost,
          ...(!ownPhoto && isPhotoComing && photoComing.current && { photo: photoComing.current }),
          product: product ?? {
            code,
            name: isOwnName ? name.trim() : null,
            ...(sample && { sample }),
            photo: ownPhoto ?? photo,
            ...read,
            since: today,
            isDated: false,
            shelf: n,
            lots: [],
            supplier,
            ordered: null,
          },
        });
      }}
    >
      <div
        className="arrival-name"
        data-waiting={(isPhotoComing && !ownPhoto) || undefined}
        // What the search will say needs room: the form below must not move under the thumb.
        data-stranger={isStranger || undefined}
      >
        <Picture of={product ?? { sample, photo: ownPhoto ?? photo }} locale={locale} />
        <div>
          <h3>{product ? nameOf(product, texts) : name.trim() || words.isNew}</h3>
          <p role="status">
            {product ? (
              texts.product.remains(count(product), product.shelf)
            ) : sample ? (
              words.isNew
            ) : isWithoutBars ? (
              words.noCode
            ) : !lookup ? (
              words.searching
            ) : lookup.kind === 'found' ? (
              <a href={productPage(code)} target="_blank" rel="noreferrer">
                {photo && !ownPhoto ? words.found : words.foundName}
              </a>
            ) : (
              words[lookup.kind]
            )}
          </p>
          {(isStranger || (isWithoutBars && !product)) && (
            <div data-hidden={(isStranger && !lookup) || undefined}>
              <PhotoButton hasPhoto={Boolean(ownPhoto ?? photo)} texts={texts} pose={pose} onPhoto={setOwnPhoto} />
            </div>
          )}
        </div>
      </div>

      {!product && (
        <>
          <label className="field">
            <span>{texts.product.name}</span>
            <input
              ref={nameField}
              value={name}
              onChange={(event) => {
                isTyped.current = true;
                setIsNameMissing(false);
                setName(event.target.value);
              }}
              maxLength={80}
              aria-invalid={isNameMissing}
              aria-describedby={isNameMissing ? 'name-missing' : undefined}
            />
            {isNameMissing && (
              <small id="name-missing" className="urgent" role="alert">
                {words.needsName}
              </small>
            )}
          </label>
          <Choice
            name="arrival-supplier"
            legend={texts.product.supplier}
            options={suppliers.map((id) => [id, texts.suppliers[id]] as const)}
            value={supplier}
            onChange={setSupplier}
          />
          <PriceFields id="arrival" prices={prices} isChecked={isChecked} locale={locale} texts={texts} onChange={setPrices} />
          {(isStranger || isWithoutBars) && <p className="once">{texts.prices.once}</p>}
        </>
      )}

      <div className="field" role="group" aria-label={howMany}>
        <span>{howMany}</span>
        <Stepper value={n} less={words.less} more={words.more} min={1} max={MAX} label={howMany} onChange={setN} />
      </div>

      {product && (
        <PriceFields id="arrival" only="cost" prices={prices} isChecked={isChecked} locale={locale} texts={texts} onChange={setPrices} />
      )}
      <Choice
        name="until"
        legend={words.until}
        options={[
          ['week', words.week],
          ['month', words.month],
          ['quarter', words.quarter],
          ['year', words.year],
          ['other', words.other],
          ['none', words.noDate],
        ]}
        value={until ?? ''}
        onChange={(one) => setUntil(one as Until)}
      />
      {until === 'other' && <Calendar label={words.other} value={other} from={today} locale={locale} texts={texts} onChange={setOther} />}
      <p className={isChecked && isDateMissing ? 'until urgent' : 'until'} role="status">
        {day ? texts.product.expires(sayDay(day, locale, true)) : isDateMissing ? isChecked && words.needsDate : words.noDate}
      </p>

      <div className="form-end">
        <button type="submit" className="button">
          {isSale ? texts.product.save : words.put}
        </button>
        <button
          type="button"
          className="button second"
          onClick={() => {
            isDone.current = true;
            onCancel();
          }}
        >
          {texts.product.cancel}
        </button>
      </div>
    </form>
  );
}
