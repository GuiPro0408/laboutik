import { nextWeekday, type Day } from './days';
import type { Cents } from './money';
import type { SampleId } from './samples';

export type SupplierId = 'filao' | 'letchi';
/** The day of the week each supplier comes: Thursday and Saturday. */
export const ROUNDS: Record<SupplierId, number> = { filao: 4, letchi: 6 };
/** The next time a supplier comes. Never today: the order would be too late. */
export const nextRound = (supplier: SupplierId, today: Day) => nextWeekday(today, ROUNDS[supplier]);
/** Items that share a date and a price paid. No date: nothing to watch, like soap. No cost: nobody has said. */
export type Lot = { n: number; until: Day | null; cost: Cents | null };
export type Order = { n: number; due: Day };
export type Product = {
  code: string;
  /** Null for the products of the demo, whose name follows the language of the page. */
  name: string | null;
  sample?: SampleId;
  photo: string | null;
  /** What the customer pays, and what the shop paid the last time, in cents. Null when nobody has said. */
  price: Cents | null;
  cost: Cents | null;
  /** Packets of this product carry a date, even when there is none left to say which. */
  isDated: boolean;
  /** The day it came to the shop. */
  since: Day;
  /** How many the shelf holds. */
  shelf: number;
  lots: Lot[];
  supplier: SupplierId;
  /** What is on its way, and the day it should be here. */
  ordered: Order | null;
  /**
   * What was bought, sold and lost at the last price paid, day by day, for a month. A price typed
   * wrong at a delivery can then be corrected everywhere it was written.
   */
  trail?: Record<Day, { bought: number; sold: number; lost: number }>;
};

const LOW = 1 / 3;
export const MAX = 9999;

export const count = (product: Product) => product.lots.reduce((total, { n }) => total + n, 0);
export const countPast = (product: Product, today: Day) =>
  product.lots.reduce((total, { n, until }) => total + (until !== null && until < today ? n : 0), 0);
/** What can still be sold: an expired item is on the shelf, but it is not stock any more. */
export const countGood = (product: Product, today: Day) => count(product) - countPast(product, today);
export const missing = (product: Product) => Math.max(1, product.shelf - count(product));
export const level = (product: Product) => Math.min(1, count(product) / product.shelf);

/** An order is waited for until someone says that it has arrived, or that it will not come. */
export const comingOf = (product: Product, today: Day) => (product.ordered && product.ordered.due >= today ? product.ordered : null);
export const lateOf = (product: Product, today: Day) => (product.ordered && product.ordered.due < today ? product.ordered : null);
export const isLow = (product: Product, today: Day) => !product.ordered && countGood(product, today) < product.shelf * LOW;

/** The date that comes first. The lots are always kept in that order. */
export const firstDate = (product: Product): Day | null => product.lots[0]?.until ?? null;

/** The closest date first, and one lot for each date and price. */
export function tidy(lots: Lot[]): Lot[] {
  const kept: Lot[] = [];
  for (const lot of lots) {
    const same = kept.findIndex(({ until, cost }) => until === lot.until && cost === lot.cost);
    if (same >= 0) kept[same] = { ...lot, n: kept[same]!.n + lot.n };
    else kept.push(lot);
  }
  return kept.filter(({ n }) => n > 0).sort((a, b) => (a.until ?? '9999').localeCompare(b.until ?? '9999'));
}

const change = (products: Product[], code: string, update: (product: Product) => Product) =>
  products.map((product) => (product.code === code ? update(product) : product));

/**
 * The items with the closest date go first: that is how a shelf should be kept. Says which ones
 * have gone. When the shelf was said to be empty, the rest comes from nowhere: the count was wrong.
 */
export function take(product: Product, wanted: number): { product: Product; taken: Lot[] } {
  let left = wanted;
  const taken: Lot[] = [];
  const lots = product.lots.map((lot) => {
    const n = Math.min(lot.n, left);
    left -= n;
    if (n) taken.push({ ...lot, n });
    return { ...lot, n: lot.n - n };
  });
  return { product: { ...product, lots: tidy(lots) }, taken };
}
export const replace = (products: Product[], product: Product) => change(products, product.code, () => product);
/** Items that come back to the shelf. It is not a delivery: an order on its way still comes. */
export const putBack = (products: Product[], code: string, lots: Lot[]) =>
  change(products, code, (product) => ({
    ...product, // Before those of the same date: they had left first.
    lots: tidy([...lots, ...product.lots]),
  }));

export const receive = (products: Product[], code: string, arrived: number, until: Day | null, cost: Cents | null) =>
  change(products, code, (product) => {
    const n = Math.min(arrived, MAX - count(product));
    return {
      ...product,
      lots: tidy([...product.lots, { n, until, cost }]),
      ordered: null,
      isDated: n ? until !== null : product.isDated,
    };
  });

/**
 * The number on the shelf, counted by hand. The oldest go first, and what is added joins the newest.
 * When at least half of an order appears at once, the order has arrived.
 */
export const setCount = (products: Product[], code: string, wanted: number) =>
  change(products, code, (product) => {
    const extra = wanted - count(product);
    if (extra < 0) return take(product, -extra).product;
    const last = product.lots.at(-1) ?? { until: null, cost: product.cost };
    const isDelivery = product.ordered && extra >= product.ordered.n / 2;
    return { ...product, lots: tidy([...product.lots, { ...last, n: extra }]), ordered: isDelivery ? null : product.ordered };
  });

/** A shelf that was counted: what it held at first, what it holds since, and what is missing while nobody has said why. */
export type Counted = { start: Lot[]; left: Lot[]; missing: Lot[] };
/**
 * A number corrected twice is compared with the first one: 44, then 440 by mistake, then 40, is
 * four fewer, and the dates are still those of the 44.
 */
export function countAgain(product: Product, n: number, before?: Counted): { product: Product; counted: Counted } {
  const start = before && before.left === product.lots ? before.start : tidy([...(before?.missing ?? []), ...product.lots]);
  const first = { ...product, lots: start };
  const [counted] = setCount([first], product.code, n) as [Product];
  return { product: counted, counted: { start, left: counted.lots, missing: take(first, Math.max(0, count(first) - n)).taken } };
}

/** A date read wrong on some items. They are found by the date they had: some may have been sold in the meantime. */
export type Redated = { from: Day | null; to: Day | null };
export const redateLots = (lots: Lot[], dates: Redated[]): Lot[] =>
  lots.map((lot) => {
    const found = dates.find(({ from }) => from === lot.until);
    return found ? { ...lot, until: found.to } : lot;
  });
export const redate = (products: Product[], code: string, dates: Redated[]) =>
  dates.length === 0
    ? products
    : change(products, code, (product) => {
        const lots = tidy(redateLots(product.lots, dates));
        return { ...product, lots, isDated: lots.length ? lots.some(({ until }) => until !== null) : product.isDated };
      });

export const throwPast = (products: Product[], code: string, today: Day) =>
  change(products, code, (product) => ({ ...product, lots: product.lots.filter(({ until }) => until === null || until >= today) }));

export const add = (products: Product[], product: Product) =>
  products.some(({ code }) => code === product.code) ? products : [...products, product];
export const edit = (
  products: Product[],
  code: string,
  changes: Partial<Pick<Product, 'name' | 'shelf' | 'supplier' | 'photo' | 'price' | 'cost'>>,
) => change(products, code, (product) => ({ ...product, ...changes }));
export const remove = (products: Product[], code: string) => products.filter((product) => product.code !== code);

export const markOrdered = (products: Product[], quantities: Record<string, number>, due: Day) =>
  products.map((product) => (quantities[product.code] ? { ...product, ordered: { n: quantities[product.code]!, due } } : product));
/** The supplier will not come, or the message was wrong: nothing is waited for any more. */
export const cancelOrder = (products: Product[], supplier: SupplierId) =>
  products.map((product) => (product.supplier === supplier && product.ordered ? { ...product, ordered: null } : product));
