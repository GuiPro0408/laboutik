import { isDay, type Day } from './days';
import { ALWAYS, NOTHING, type Receipt, type Rent, type Sales, type Shop, type TicketLine } from './shop';
import { factsOf, sampleShop } from './samples';
import type { Lot, Product } from './stock';

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Some browsers forbid even looking at the storage. The page then remembers nothing, and works all the same. */
export function openStore(): Store {
  try {
    window.localStorage.getItem('');
    return window.localStorage;
  } catch {
    // Nothing can be kept: the shopkeeper has to be told.
    const refuse = () => {
      throw new Error('forbidden');
    };
    return { getItem: () => null, setItem: refuse, removeItem: () => {} };
  }
}

const SHOP = 'laboutik:shop';
const WELCOMED = 'laboutik:welcomed';

const isCount = (value: unknown, min: number) => Number.isInteger(value) && (value as number) >= min && (value as number) < 100_000;
const isPrice = (value: unknown) => value === null || (Number.isInteger(value) && (value as number) >= 0);
const isTally = (tally: unknown) => {
  const kept = (tally ?? {}) as Record<string, unknown>;
  return Object.keys(NOTHING).every((key) => Number.isInteger(kept[key]));
};
const isTicketLine = (line: unknown): line is TicketLine => {
  const { code, n, price } = (line ?? {}) as Record<string, unknown>;
  return typeof code === 'string' && isCount(n, 1) && isPrice(price);
};
const isLot = (lot: unknown) => {
  const { n, until, cost } = (lot ?? {}) as Record<string, unknown>;
  return isCount(n, 1) && (until === null || isDay(until)) && isPrice(cost);
};
const isReceipt = (receipt: unknown): receipt is Receipt => {
  const { id, day, at, lines } = (receipt ?? {}) as Record<string, unknown>;
  return (
    Number.isInteger(id) &&
    isDay(day) &&
    typeof at === 'string' &&
    Array.isArray(lines) &&
    lines.every(
      (line: Partial<Receipt['lines'][number]> | null) =>
        typeof line?.code === 'string' && isTally(line.tally) && Array.isArray(line.lots) && line.lots.every(isLot),
    )
  );
};
const isRent = (rent: unknown): rent is Rent => {
  const { from, month } = (rent ?? {}) as Record<string, unknown>;
  return isDay(from) && month !== null && isPrice(month);
};
const isOrder = (order: unknown) => {
  const { n, due } = (order ?? {}) as Record<string, unknown>;
  return isCount(n, 1) && isDay(due);
};
const isTrail = (trail: unknown) =>
  trail === undefined ||
  (typeof trail === 'object' &&
    trail !== null &&
    Object.entries(trail).every(
      ([day, step]) =>
        isDay(day) && ['bought', 'sold', 'lost'].every((key) => Number.isInteger((step as Record<string, unknown> | null)?.[key])),
    ));
const isProduct = (value: unknown): value is Product => {
  const { code, name, sample, photo, shelf, lots, supplier, ordered, price, cost, since, isDated, trail } = (value ?? {}) as Record<
    string,
    unknown
  >;
  return (
    typeof code === 'string' &&
    (typeof name === 'string' || (name === null && typeof sample === 'string')) &&
    (photo === null || (typeof photo === 'string' && photo.startsWith('data:image/'))) &&
    isCount(shelf, 1) &&
    Array.isArray(lots) &&
    lots.every(isLot) &&
    (supplier === 'filao' || supplier === 'letchi') &&
    (ordered === null || isOrder(ordered)) &&
    isPrice(price) &&
    isPrice(cost) &&
    isDay(since) &&
    typeof isDated === 'boolean' &&
    isTrail(trail)
  );
};

/** Thirteen months: enough to compare with last year, and never more than the browser can hold. */
const KEPT_DAYS = 400;
const readSales = (kept: unknown): Sales =>
  Object.fromEntries(
    Object.entries((kept ?? {}) as Record<string, unknown>)
      .filter(([day, tallies]) => isDay(day) && typeof tallies === 'object' && tallies !== null)
      .map(([day, tallies]) => [
        day,
        Object.fromEntries(
          Object.entries(tallies as Record<string, object>)
            .map(([code, tally]) => [code, { ...NOTHING, ...tally }] as const)
            .filter(([, tally]) => isTally(tally)),
        ),
      ]),
  ) as Sales;

type Saved = {
  products?: unknown;
  sales?: unknown;
  fixed?: unknown;
  rents?: unknown;
  ticket?: unknown;
  receipts?: unknown;
  gone?: unknown;
};
const listOf = <T>(value: unknown, isOne: (one: unknown) => one is T): T[] => (Array.isArray(value) ? value.filter(isOne) : []);

/** What an older version did not write is completed: nobody loses their shop because the demo has changed. */
function complete(value: unknown, today: Day): unknown {
  const product = (value ?? {}) as Partial<Product>;
  const facts = factsOf(product.code ?? '');
  const cost = product.cost === undefined ? (facts?.cost ?? null) : product.cost;
  const lots = Array.isArray(product.lots) ? (product.lots as Omit<Lot, 'cost'>[]).map((lot) => ({ cost, ...lot })) : product.lots;
  return {
    price: facts?.price ?? null,
    since: today,
    isDated: Array.isArray(lots) && lots.some((lot) => lot.until !== null),
    ...product,
    cost,
    lots,
  };
}

/** The shop as it was left. What cannot be read is dropped, product by product and day by day. */
export function readShop(store: Store, today: Day): Shop | null {
  try {
    const kept = JSON.parse(store.getItem(SHOP) ?? 'null') as Saved | unknown[] | null;
    // The first version of the demo kept a list of products, without prices and without sales: those of the demo come back.
    const saved: Saved = Array.isArray(kept) ? { ...sampleShop(today), products: kept } : (kept ?? {});
    if (!Array.isArray(saved.products)) return null;
    // One rent for ever, before it could change from a day on.
    const rents = typeof saved.fixed === 'number' && isPrice(saved.fixed) ? [{ from: ALWAYS, month: saved.fixed }] : saved.rents;
    return {
      products: saved.products.map((product) => complete(product, today)).filter(isProduct),
      sales: readSales(saved.sales),
      rents: listOf(rents, isRent).sort((a, b) => a.from.localeCompare(b.from)),
      ticket: listOf(saved.ticket, isTicketLine),
      receipts: listOf(saved.receipts, isReceipt),
      gone: (typeof saved.gone === 'object' && saved.gone !== null ? saved.gone : {}) as Shop['gone'],
    };
  } catch {
    return null;
  }
}

export type Kept = 'all' | 'without photos' | 'nothing';
/** When the browser is full, the photos go before the stock does. It says what could be kept. */
export function keepShop(store: Store, shop: Shop): Kept {
  const sales = Object.fromEntries(Object.entries(shop.sales).sort().slice(-KEPT_DAYS));
  const bare = shop.products.map((product) => ({ ...product, photo: null }));
  for (const [products, kept] of [
    [shop.products, 'all'],
    [bare, 'without photos'],
  ] as const) {
    try {
      store.setItem(SHOP, JSON.stringify({ ...shop, products, sales }));
      return kept;
    } catch {
      // Too big: try again without the photos.
    }
  }
  return 'nothing';
}
export const forget = (store: Store) => store.removeItem(SHOP);

export const isWelcomed = (store: Store) => store.getItem(WELCOMED) !== null;
export const welcome = (store: Store) => {
  try {
    store.setItem(WELCOMED, '1');
  } catch {
    // The hint will come back next time: no harm done.
  }
};

const TILL = 'laboutik:till';
/** The page is about to be loaded again from the till: it will open there, with what the customer gives. */
export const comeBack = (given: string) => {
  try {
    window.sessionStorage.setItem(TILL, given);
  } catch {
    // The ticket is kept elsewhere: only the window has to be opened again.
  }
};
/** What the customer was giving, once. Null when nobody was at the till. */
export function wasAtTill(): string | null {
  try {
    const given = window.sessionStorage.getItem(TILL);
    window.sessionStorage.removeItem(TILL);
    return given;
  } catch {
    return null;
  }
}
