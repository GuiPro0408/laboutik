import { useEffect, useRef, useState } from 'react';
import type { Day, Locale } from '../lib/days';
import type { Look } from '../lib/look';
import { readPrice, rupees, type Cents } from '../lib/money';
import { nameOf, newsOf, suppliers, whenComes } from '../lib/product-words';
import { count, isLow, level, MAX, type Product, type Redated, type SupplierId } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Ask } from '../ui/ask';
import { Choice } from '../ui/choice';
import { Gauge } from '../ui/gauge';
import { PhotoButton } from '../ui/photo-button';
import { Picture } from '../ui/picture';
import { PriceFields, pricesOf, readPrices, type Prices } from '../ui/price-fields';
import { Stepper } from '../ui/stepper';
import { ANY_DAY } from '../use-shop';
import { PacketDates, type NewDates } from './packet-dates';

export type ProductActions = {
  /** One left the shelf for money. Gives the number to undo it with. */
  onSellOne: (code: string) => number;
  /** The number was wrong. Nothing is sold by itself: what is missing is asked about. */
  onCount: (code: string, n: number) => void;
  onMore: (code: string) => void;
  /** Was what is missing sold? */
  onAnswer: (code: string, isSold: boolean) => void;
  /** A press on − by mistake, taken back with +. */
  onUnsell: (code: string, change: number) => void;
  onLose: (code: string) => void;
  onThrowPast: (code: string) => void;
  onEdit: (
    code: string,
    changes: { name: string | null; shelf: number; supplier: SupplierId; photo: string | null; price: Cents | null; cost: Cents | null },
    dates: Redated[],
    /** The buying price was wrong since the last delivery. */
    isMistake: boolean,
  ) => void;
  onRemove: (code: string) => void;
};
type Props = ProductActions & {
  product: Product;
  look: Look;
  /** How many were missing at the last count, while nobody has said why. */
  missing: number;
  undoable: number | null;
  today: Day | null;
  locale: Locale;
  texts: Texts;
  titleId: string;
};

/**
 * What was being changed and is not saved yet, by product. Another product is pressed, a tablet is
 * turned: the form goes away, and comes back as it was.
 */
const begun = new Map<
  string,
  { name: string; shelf: number; supplier: SupplierId; prices: Prices; dates: NewDates; photo: string | null }
>();

/** One product, up close. The same thing stands beside the list on a computer, and opens over it on a phone. */
export function Details(props: Props) {
  const {
    product,
    look,
    today,
    locale,
    texts,
    titleId,
    undoable,
    missing,
    onSellOne,
    onCount,
    onMore,
    onAnswer,
    onUnsell,
    onLose,
    onThrowPast,
  } = props;
  const [isEditing, setIsEditing] = useState(() => begun.has(product.code));
  /** The photo chosen while editing, shown at once and kept only if the form is saved. */
  const [photo, setPhoto] = useState(() => begun.get(product.code)?.photo ?? product.photo);
  const edit = (isOpen: boolean) => {
    begun.delete(product.code);
    setPhoto(product.photo);
    setIsEditing(isOpen);
  };
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  // The form goes away: the keyboard goes back to the button that opened it.
  useEffect(() => {
    if (wasEditing.current && !isEditing) editButton.current?.focus({ preventScroll: true });
    wasEditing.current = isEditing;
  }, [isEditing]);
  /** The sales just made with −, for + to take them back. */
  const [taps, setTaps] = useState<number[]>([]);
  const words = texts.product;
  const { left, past, good } = look;
  const news = today ? newsOf(product, look, today, locale, texts) : null;

  return (
    <div className="details">
      <div className="details-photo">
        <Picture of={isEditing ? { ...product, photo } : product} locale={locale} isLarge />
      </div>
      {isEditing ? (
        <EditForm {...props} photo={photo} onPhoto={setPhoto} onClose={() => edit(false)} />
      ) : (
        <>
          <div className="details-name">
            <div>
              <h2 id={titleId}>{nameOf(product, texts)}</h2>
              {news && <p className={news.isUrgent ? 'urgent' : undefined}>{news.text}</p>}
              <p>
                {product.price !== null && <b>{rupees(product.price, locale)}</b>}
                {product.price !== null && ' · '}
                {today
                  ? `${texts.suppliers[product.supplier]}, ${texts.comes(whenComes(product.supplier, today, locale))}`
                  : texts.suppliers[product.supplier]}
              </p>
            </div>
            <button ref={editButton} type="button" className="quiet" onClick={() => edit(true)}>
              {words.edit}
            </button>
          </div>
          <Gauge code={product.code} level={level(product)} isLow={isLow(product, today ?? ANY_DAY)} />
          {past > 0 && (
            <button type="button" className="button second" onClick={() => onThrowPast(product.code)}>
              {words.throwPast(past)}
            </button>
          )}
          <Stepper
            value={count(product)}
            note={words.left(product.shelf)}
            less={words.less}
            more={words.more}
            lessShort={words.lessShort}
            moreShort={words.moreShort}
            max={MAX}
            label={words.count}
            onChange={(n, isTyped) => {
              if (isTyped) {
                setTaps([]);
                return onCount(product.code, n);
              }
              if (n < count(product)) return setTaps([...taps, onSellOne(product.code)]);
              const tap = taps.at(-1);
              if (tap === undefined || tap !== undoable) return onMore(product.code);
              setTaps(taps.slice(0, -1));
              onUnsell(product.code, tap);
            }}
          />
          <div className="details-pace">
            {missing > 0 ? (
              <Ask
                key={missing}
                question={words.counted(missing)}
                yes={words.yesSold}
                no={words.notSold}
                onYes={() => onAnswer(product.code, true)}
                onNo={() => onAnswer(product.code, false)}
              />
            ) : (
              <>
                <p>{good < 1 ? words.empty : left !== null && texts.sales.endsIn(left)}</p>
                {count(product) > 0 && (
                  <button type="button" className="quiet" onClick={() => onLose(product.code)}>
                    {words.lost}
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function EditForm({
  product,
  today,
  locale,
  texts,
  titleId,
  photo,
  onPhoto,
  onEdit,
  onRemove,
  onClose,
}: Props & { photo: string | null; onPhoto: (photo: string | null) => void; onClose: () => void }) {
  const words = texts.product;
  const first = nameOf(product, texts);
  const kept = begun.get(product.code);
  const [name, setName] = useState(kept?.name ?? first);
  const [shelf, setShelf] = useState(kept?.shelf ?? product.shelf);
  const [supplier, setSupplier] = useState(kept?.supplier ?? product.supplier);
  const [prices, setPrices] = useState(() => kept?.prices ?? pricesOf(product, locale));
  const [dates, setDates] = useState<NewDates>(kept?.dates ?? new Map());
  const [isChecked, setIsChecked] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [why, setWhy] = useState<'mistake' | 'next'>('mistake');
  const cost = readPrice(prices.cost);
  const usual = pricesOf(product, locale);
  const isBegun =
    name !== first ||
    shelf !== product.shelf ||
    supplier !== product.supplier ||
    prices.price !== usual.price ||
    prices.cost !== usual.cost ||
    dates.size > 0 ||
    photo !== product.photo;
  useEffect(() => {
    if (isBegun) begun.set(product.code, { name, shelf, supplier, prices, dates, photo });
    else begun.delete(product.code);
  });
  const isCostChanged = product.cost !== null && typeof cost === 'number' && cost !== product.cost;

  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        const read = readPrices(prices);
        if (!read) {
          setIsChecked(true);
          event.currentTarget.querySelector<HTMLElement>('.prices input')?.focus();
          return;
        }
        // An unchanged name keeps following the language of the page.
        onEdit(
          product.code,
          { name: name.trim() === first ? product.name : name.trim(), shelf, supplier, photo, ...read },
          [...dates].map(([from, to]) => ({ from, to })).filter(({ from, to }) => from !== to),
          isCostChanged && why === 'mistake',
        );
        onClose();
      }}
    >
      <h2 id={titleId} className="only-heard">
        {words.edit} {first}
      </h2>
      <div className="edit-photo">
        <PhotoButton hasPhoto={Boolean(photo ?? product.sample)} texts={texts} onPhoto={onPhoto} />
        {photo && (
          <button type="button" className="quiet" onClick={() => onPhoto(null)}>
            {texts.photo.remove}
          </button>
        )}
      </div>
      <label className="field">
        <span>{words.name}</span>
        <input value={name} onChange={(event) => setName(event.target.value)} required pattern=".*\S.*" maxLength={80} autoFocus />
      </label>
      <PriceFields id="edit" prices={prices} isChecked={isChecked} locale={locale} texts={texts} onChange={setPrices} />
      {/* A mistake changes what was written, a new price does not: only the shopkeeper knows which it is. */}
      {isCostChanged && (
        <Choice
          name="edit-why"
          legend={texts.prices.why}
          options={[
            ['mistake', texts.prices.mistake],
            ['next', texts.prices.next],
          ]}
          value={why}
          onChange={setWhy}
        />
      )}
      {today && product.lots.length > 0 && (
        <PacketDates lots={product.lots} dates={dates} today={today} locale={locale} texts={texts} onChange={setDates} />
      )}
      <div className="field">
        <span>{words.shelf}</span>
        <Stepper
          value={shelf}
          less={texts.scanner.less}
          more={texts.scanner.more}
          min={1}
          max={MAX}
          label={words.shelf}
          onChange={setShelf}
        />
      </div>
      <Choice
        name="edit-supplier"
        legend={words.supplier}
        options={suppliers.map((id) => [id, texts.suppliers[id]] as const)}
        value={supplier}
        onChange={setSupplier}
      />
      {!isLeaving && (
        <div className="form-end">
          <button type="submit" className="button">
            {words.save}
          </button>
          <button type="button" className="button second" onClick={onClose}>
            {words.cancel}
          </button>
        </div>
      )}
      {isLeaving ? (
        <Ask
          question={words.askRemove(first)}
          yes={words.yesRemove}
          no={words.keep}
          isGrave
          onYes={() => {
            begun.delete(product.code);
            onRemove(product.code);
          }}
          onNo={() => setIsLeaving(false)}
        />
      ) : (
        <button type="button" className="quiet urgent" onClick={() => setIsLeaving(true)}>
          {words.remove}
        </button>
      )}
    </form>
  );
}
