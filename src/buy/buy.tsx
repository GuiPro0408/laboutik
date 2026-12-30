import { useState, type Dispatch, type SetStateAction } from 'react';
import { sayDay, sayWeekday, type Day, type Locale } from '../lib/days';
import type { Look } from '../lib/look';
import { composeOrder, whatsappLink } from '../lib/order';
import { nameOf, newsOf, suppliers, whenComes } from '../lib/product-words';
import type { Received, Shop } from '../lib/shop';
import { MAX, missing, nextRound, type Product, type SupplierId } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Dialog } from '../ui/dialog';
import { ScanIcon } from '../ui/icons';
import { Picture } from '../ui/picture';
import { Quantity } from '../ui/quantity';
import { Select } from '../ui/select';
import { DeliveryForm, type DeliveryLines } from './delivery';

/** What the shopkeeper has begun and not finished: a customer comes in, the window closes, and nothing is lost. */
export type BuyDraft = {
  /** The quantities that were changed. The rest follows the shelves, at every moment. */
  edits: Record<string, number>;
  /** The deliveries being counted. */
  counted: Partial<Record<SupplierId, DeliveryLines>>;
};
export const NO_DRAFT: BuyDraft = { edits: {}, counted: {} };

const goTo = (id: string) =>
  requestAnimationFrame(() => {
    const place = document.getElementById(id);
    place?.focus({ preventScroll: true });
    place?.scrollIntoView({ block: 'nearest' });
  });

/** What is on its way, what is needed with a message already written for each supplier, and what arrives without warning. */
export function Buy({
  shop,
  looks,
  today,
  locale,
  texts,
  undoable,
  draft,
  onDraft,
  onOrder,
  onCancelOrder,
  onDeliver,
  onRest,
  onScan,
  onUndo,
  onClose,
}: {
  shop: Shop;
  looks: Record<string, Look>;
  today: Day;
  locale: Locale;
  texts: Texts;
  undoable: number | null;
  draft: BuyDraft;
  onDraft: Dispatch<SetStateAction<BuyDraft>>;
  onOrder: (quantities: Record<string, number>, due: Day) => number;
  onCancelOrder: (supplier: SupplierId) => void;
  onDeliver: (lines: Received[]) => number;
  /** What was short, and will come the next time. */
  onRest: (missing: Record<string, number>, due: Day) => void;
  onScan: () => void;
  onUndo: (change: number) => void;
  onClose: () => void;
}) {
  const words = texts.ordering;
  const { products } = shop;
  const { edits } = draft;
  const setEdits = (next: Record<string, number>) => onDraft((now) => ({ ...now, edits: next }));
  /** The orders that have left, each with the number of its change, to be able to take the last one back. */
  const [sent, setSent] = useState<Partial<Record<SupplierId, number>>>({});
  const [unpacking, setUnpacking] = useState<SupplierId | null>(null);
  const [delivered, setDelivered] = useState<{ n: number; change: number; missing: Record<string, number>; due: Day } | null>(null);
  /** What has just happened further up or down, for those who do not see it. */
  const [said, setSaid] = useState('');

  const low = Object.values(looks).filter(({ place }) => place === 'low').length;
  const needed = Object.fromEntries(products.flatMap(({ code }) => (looks[code]!.buy > 0 ? [[code, looks[code]!.buy]] : [])));
  const soon = Object.keys(needed).length - low;
  const wanted: Record<string, number> = { ...needed, ...edits };
  const set = (code: string, n: number) => setEdits({ ...edits, [code]: Math.min(MAX, Math.max(0, n)) });

  const deliveries = suppliers
    .map((supplier) => ({ supplier, lines: products.filter((product) => product.supplier === supplier && product.ordered) }))
    .filter(({ lines }) => lines.length > 0)
    // The one that is at the door comes first.
    .sort((a, b) => a.lines[0]!.ordered!.due.localeCompare(b.lines[0]!.ordered!.due));
  const orders = suppliers
    .map((supplier) => ({
      supplier,
      when: whenComes(supplier, today, locale),
      due: nextRound(supplier, today),
      lines: products.filter((product) => product.supplier === supplier && wanted[product.code] !== undefined && !product.ordered),
    }))
    .filter(({ lines }) => lines.length > 0);
  const others = products.filter((product) => wanted[product.code] === undefined && !product.ordered);

  /** Why it is on the list. */
  const reasonFor = (product: Product) => {
    const look = looks[product.code]!;
    const news = look.place === 'fine' ? newsOf(product, look, today, locale, texts) : null;
    if (news) return news.text;
    return look.place !== 'low' && look.left !== null ? texts.sales.endsIn(look.left) : texts.product.remains(look.good, product.shelf);
  };
  const listOf = (numbers: Record<string, number>) =>
    products.flatMap((product) => (numbers[product.code] ? [`${numbers[product.code]} × ${nameOf(product, texts)}`] : [])).join(', ');

  return (
    <Dialog className="ordering" labelledBy="order-title" title={words.title} close={texts.close} onClose={onClose}>
      <p className="only-heard" role="status">
        {said}
      </p>
      {delivered && (
        <div className="delivered">
          <div className="sent" id="delivered" tabIndex={-1} role="status">
            {texts.delivery.done(delivered.n)}
            {delivered.change === undoable && (
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  onUndo(delivered.change);
                  setDelivered(null);
                }}
              >
                {words.undo}
              </button>
            )}
          </div>
          {listOf(delivered.missing) && (
            <>
              <p>{texts.delivery.short(listOf(delivered.missing))}</p>
              <button
                type="button"
                className="button second"
                onClick={() => {
                  onRest(delivered.missing, delivered.due);
                  setSaid(texts.delivery.waiting);
                  setDelivered({ ...delivered, missing: {} });
                }}
              >
                {texts.delivery.later}
              </button>
            </>
          )}
        </div>
      )}
      {deliveries.map(({ supplier, lines }) => {
        const { due } = lines[0]!.ordered!;
        const isLate = due < today;
        const change = sent[supplier];
        return (
          <section key={supplier} aria-labelledby={`delivery-${supplier}`}>
            <h3 id={`delivery-${supplier}`} tabIndex={-1}>
              {texts.suppliers[supplier]}{' '}
              {unpacking !== supplier && (
                <span className={isLate ? 'urgent' : undefined}>
                  {isLate ? texts.delivery.late(sayDay(due, locale)) : texts.delivery.expected(sayWeekday(due, today, locale))}
                </span>
              )}
            </h3>
            {unpacking === supplier ? (
              <DeliveryForm
                products={lines}
                today={today}
                locale={locale}
                texts={texts}
                draft={draft.counted[supplier]}
                onDraft={(counted) => onDraft((now) => ({ ...now, counted: { ...now.counted, [supplier]: counted } }))}
                onCancel={() => {
                  setUnpacking(null);
                  goTo(`delivery-${supplier}`);
                }}
                onDeliver={(received) => {
                  const short = lines.flatMap(({ code, ordered }) => {
                    const n = ordered!.n - (received.find((line) => line.code === code)?.n ?? 0);
                    return n > 0 ? [[code, n]] : [];
                  });
                  setDelivered({
                    n: received.reduce((total, { n }) => total + n, 0),
                    change: onDeliver(received),
                    missing: Object.fromEntries(short),
                    due: nextRound(supplier, today),
                  });
                  onDraft((now) => ({ ...now, counted: { ...now.counted, [supplier]: undefined } }));
                  setSent({ ...sent, [supplier]: undefined });
                  setUnpacking(null);
                  // What happened is said at the top.
                  goTo('delivered');
                }}
              />
            ) : (
              <>
                {change !== undefined && (
                  <div className="sent" role="status">
                    {words.sent}
                    {change === undoable && (
                      <button
                        type="button"
                        className="quiet"
                        onClick={() => {
                          onUndo(change);
                          setSent({ ...sent, [supplier]: undefined });
                        }}
                      >
                        {words.undo}
                      </button>
                    )}
                  </div>
                )}
                <p className="on-the-way">{listOf(Object.fromEntries(lines.map(({ code, ordered }) => [code, ordered!.n])))}</p>
                {/* A supplier who comes tomorrow is not at the door: the big button is for today. */}
                <button type="button" className={due > today ? 'button second' : 'button'} onClick={() => setUnpacking(supplier)}>
                  {texts.delivery.arrived}
                </button>
                {change === undefined && (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => {
                      onCancelOrder(supplier);
                      // What had been asked is written again: one corrects a line, and sends.
                      if (!isLate) setEdits({ ...edits, ...Object.fromEntries(lines.map(({ code, ordered }) => [code, ordered!.n])) });
                      setSaid(texts.delivery.cancelled);
                      goTo(`order-${supplier}`);
                    }}
                  >
                    {isLate ? texts.delivery.never : texts.delivery.cancel}
                  </button>
                )}
              </>
            )}
          </section>
        );
      })}

      {orders.length > 0 ? (
        <p>
          {low + soon > 0 && words.why(low, soon)} {words.opens}
        </p>
      ) : (
        <p>{deliveries.length ? words.emptyMore : words.emptyFull}</p>
      )}
      {orders.map(({ supplier, when, due, lines }) => {
        const asked = lines.map((product) => ({ name: nameOf(product, texts), n: wanted[product.code]! }));
        const message = composeOrder(asked, due, locale);
        const isEmpty = asked.every(({ n }) => n === 0);
        return (
          <section key={supplier} aria-labelledby={`order-${supplier}`}>
            <h3 id={`order-${supplier}`} tabIndex={-1}>
              {texts.suppliers[supplier]} <span>{texts.comes(when)}</span>
            </h3>
            <ul>
              {lines.map((product) => {
                const { code } = product;
                const name = nameOf(product, texts);
                const n = wanted[code]!;
                return (
                  <li key={code} id={`line-${code}`}>
                    <Picture of={product} locale={locale} />
                    <span>
                      {name}
                      <small>{reasonFor(product)}</small>
                    </span>
                    <button type="button" aria-label={words.less(name)} aria-disabled={n === 0} onClick={() => set(code, n - 1)}>
                      −
                    </button>
                    <Quantity label={words.howMany(name)} value={n} onChange={(typed) => set(code, typed)} />
                    <button type="button" aria-label={words.more(name)} onClick={() => set(code, n + 1)}>
                      +
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="letter">{message}</p>
            {!isEmpty && (
              <a
                className="button"
                href={whatsappLink(message)}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  const ordered = Object.fromEntries(lines.map((product) => [product.code, wanted[product.code]!]));
                  setDelivered(null);
                  setSent({ ...sent, [supplier]: onOrder(ordered, due) });
                  // What was refused stays refused: it must not come back in a second message.
                  setEdits(Object.fromEntries(Object.entries(edits).filter(([code, n]) => !(code in ordered) || n === 0)));
                  goTo(`delivery-${supplier}`);
                }}
              >
                {words.send(texts.suppliers[supplier])}
              </a>
            )}
          </section>
        );
      })}

      {others.length > 0 && (
        <div className="add-line">
          <Select
            label={words.addTo}
            isLabelHidden
            placeholder={words.addTo}
            value={null}
            options={others.map((product) => ({
              value: product.code,
              label: nameOf(product, texts),
              note: reasonFor(product),
              picture: <Picture of={product} locale={locale} />,
            }))}
            onChange={(chosen) => {
              const added = products.find(({ code }) => code === chosen);
              if (!added) return;
              set(chosen, missing(added));
              setSaid(words.added(nameOf(added, texts)));
              requestAnimationFrame(() => {
                document.getElementById(`line-${chosen}`)?.scrollIntoView({ block: 'center' });
                // The last one: the list goes away, and the keyboard goes back to the top.
                if (others.length === 1) document.getElementById('order-title')?.focus();
              });
            }}
          />
        </div>
      )}
      <div className="scan-delivery">
        <button type="button" className="button second" onClick={onScan}>
          <ScanIcon />
          {texts.delivery.scan}
        </button>
        <p>{texts.delivery.scanWhy}</p>
      </div>
    </Dialog>
  );
}
