import { addDays, type Day } from './days';
import type { Cents } from './money';
import type { SampleId } from './samples';
import * as stock from './stock';
import type { Lot, Product } from './stock';

/**
 * What happened to one product in one day. The money is written at the prices of that day. What was
 * sold without a price, or without anyone knowing what it had cost, is counted apart: the day the
 * price is given, the accounts of the past are completed.
 */
export type Tally = {
  sold: number;
  money: number;
  cost: number;
  unpriced: number;
  uncosted: number;
  lost: number;
  lostMoney: number;
  bought: number;
  spent: number;
  /** Bought without anyone saying for how much. */
  unpaid: number;
};
/** By day, then by code. */
export type Sales = Record<Day, Record<string, Tally>>;
/** `price`: agreed with this customer only. Null: the price of the shop. */
export type TicketLine = { code: string; n: number; price: Cents | null };
/** One sale that is over: what it wrote in the accounts, and where the items came from, to be able to take it back. */
export type Receipt = { id: number; day: Day; at: string; lines: { code: string; tally: Tally; lots: Lot[] }[] };
/** What one month costs, whatever is sold: the rent, the electricity, the wages. It changes from a day on. */
export type Rent = { from: Day; month: Cents };
export type Shop = {
  products: Product[];
  sales: Sales;
  /** The oldest first. Empty when nobody has said. */
  rents: Rent[];
  /** What the customer at the counter has in hand, the last product first. Nothing is sold until the sale is finished. */
  ticket: TicketLine[];
  /** The sales of the day, the last one first. */
  receipts: Receipt[];
  /** The names of the products that have left: their sales are still in the accounts. */
  gone: Record<string, { name: string | null; sample?: SampleId }>;
};
/** A shop on its first morning. */
export const EMPTY: Shop = { products: [], sales: {}, rents: [], ticket: [], receipts: [], gone: {} };
/** The day and the time it is. */
export type Now = { today: Day; at: string };

export const ALWAYS: Day = '0001-01-01';
export const NOTHING: Tally = {
  sold: 0,
  money: 0,
  cost: 0,
  unpriced: 0,
  uncosted: 0,
  lost: 0,
  lostMoney: 0,
  bought: 0,
  spent: 0,
  unpaid: 0,
};
const keys = Object.keys(NOTHING) as (keyof Tally)[];
const combine = (a: Tally, b: Tally, sign: 1 | -1) => Object.fromEntries(keys.map((key) => [key, a[key] + sign * b[key]])) as Tally;
export const addTallies = (a: Tally, b: Tally): Tally => combine(a, b, 1);

const find = (shop: Shop, code: string) => shop.products.find((product) => product.code === code);
const write = (sales: Sales, day: Day, code: string, tally: Tally, sign: 1 | -1 = 1): Sales => ({
  ...sales,
  [day]: { ...sales[day], [code]: combine(sales[day]?.[code] ?? NOTHING, tally, sign) },
});
const sum = (lots: Lot[], value: (lot: Lot) => number) => lots.reduce((total, lot) => total + value(lot), 0);
const costOf = (lots: Lot[]) => sum(lots, ({ n, cost }) => n * (cost ?? 0));

type Step = NonNullable<Product['trail']>[Day];
const FOLLOWED = 31;
/** Remembers what happened at the last price paid, for the day it turns out to be wrong. */
function follow(product: Product, day: Day, step: Partial<Step>, sign: 1 | -1 = 1): Product {
  const before = product.trail?.[day] ?? { bought: 0, sold: 0, lost: 0 };
  const recent = Object.entries(product.trail ?? {}).filter(([one]) => one > addDays(day, -FOLLOWED));
  const now = {
    bought: before.bought + sign * (step.bought ?? 0),
    sold: before.sold + sign * (step.sold ?? 0),
    lost: before.lost + sign * (step.lost ?? 0),
  };
  return { ...product, trail: { ...Object.fromEntries(recent), [day]: now } };
}
const atLastPrice = (lots: Lot[], product: Product) => sum(lots, ({ n, cost }) => (cost === product.cost ? n : 0));

/** Something that only concerns the products. */
export const withProducts = (shop: Shop, update: (products: Product[]) => Product[]): Shop => ({
  ...shop,
  products: update(shop.products),
});

/** The number on the shelf was wrong: nothing was sold. */
export const correctCount = (shop: Shop, code: string, wanted: number): Shop =>
  withProducts(shop, (products) => stock.setCount(products, code, wanted));

/** Items leave the shelf for money. Everything that is sold goes through here, and leaves a receipt for the day. */
export function sell(shop: Shop, lines: TicketLine[], { today, at }: Now): Shop {
  let { products, sales } = shop;
  const written: Receipt['lines'] = [];
  for (const { code, n, price: agreed } of lines) {
    const before = products.find((product) => product.code === code);
    if (!before || n < 1) continue;
    const { product, taken } = stock.take(before, n);
    // From a shelf that was said to be empty: the count was wrong, not the customer.
    const unknown: Lot = { n: n - sum(taken, (lot) => lot.n), until: null, cost: before.cost };
    const all = unknown.n ? [...taken, unknown] : taken;
    const price = agreed ?? before.price;
    const tally: Tally = {
      ...NOTHING,
      sold: n,
      money: n * (price ?? 0),
      cost: costOf(all),
      unpriced: price === null ? n : 0,
      uncosted: sum(all, (lot) => (lot.cost === null ? lot.n : 0)),
    };
    products = stock.replace(products, follow(product, today, { sold: atLastPrice(all, product) }));
    sales = write(sales, today, code, tally);
    written.push({ code, tally, lots: taken });
  }
  if (!written.length) return shop;
  const receipts = shop.receipts.filter(({ day }) => day === today);
  return { ...shop, products, sales, receipts: [{ id: (receipts[0]?.id ?? 0) + 1, day: today, at, lines: written }, ...receipts] };
}
/** What was missing when the shelf was counted had been sold. */
export const sellMissing = (shop: Shop, code: string, lots: Lot[], now: Now): Shop =>
  sell(
    withProducts(shop, (products) => stock.putBack(products, code, lots)),
    [{ code, n: sum(lots, ({ n }) => n), price: null }],
    now,
  );
/** A sale of the day that was a mistake: the money leaves the accounts, and the items are back on the shelf. */
export function takeBack(shop: Shop, id: number): Shop {
  const receipt = shop.receipts.find((one) => one.id === id);
  if (!receipt) return shop;
  return receipt.lines.reduce(
    (now, { code, tally, lots }) => ({
      ...now,
      products: stock
        .putBack(now.products, code, lots)
        .map((product) => (product.code === code ? follow(product, receipt.day, { sold: atLastPrice(lots, product) }, -1) : product)),
      sales: write(now.sales, receipt.day, code, tally, -1),
    }),
    { ...shop, receipts: shop.receipts.filter((one) => one !== receipt) },
  );
}

/** One more for the customer at the counter. With +, the line stays under the finger; otherwise it comes on top. */
export function ring(shop: Shop, code: string, isInPlace = false): Shop {
  if (!find(shop, code)) return shop;
  const line = shop.ticket.find((one) => one.code === code);
  if (line && isInPlace) return { ...shop, ticket: shop.ticket.map((one) => (one === line ? { ...one, n: one.n + 1 } : one)) };
  const others = shop.ticket.filter((one) => one.code !== code && one.n > 0);
  return { ...shop, ticket: [{ ...(line ?? { code, price: null }), n: (line?.n ?? 0) + 1 }, ...others] };
}
/** The line stays at zero: if it went away, a second press would take the product below it. */
export function unring(shop: Shop, code: string): Shop {
  const ticket = shop.ticket.map((line) => (line.code === code ? { ...line, n: Math.max(0, line.n - 1) } : line));
  return { ...shop, ticket: ticket.some(({ n }) => n > 0) ? ticket : [] };
}
/** The customer has left without buying. */
export const clearTicket = (shop: Shop): Shop => ({ ...shop, ticket: [] });
export const finish = (shop: Shop, now: Now): Shop => clearTicket(sell(shop, shop.ticket, now));

/** A price typed at the counter. It is for this customer, unless the shop had none. */
export function priceAtCounter(shop: Shop, code: string, price: Cents): Shop {
  const product = find(shop, code);
  if (!product) return shop;
  if (product.price === null) return setPrices(shop, code, { price });
  const agreed = price === product.price ? null : price;
  return { ...shop, ticket: shop.ticket.map((line) => (line.code === code ? { ...line, price: agreed } : line)) };
}
/** The price made for this customer becomes that of the shop. */
export function keepPrice(shop: Shop, code: string): Shop {
  const line = shop.ticket.find((one) => one.code === code);
  if (!line || line.price === null) return shop;
  const priced = setPrices(shop, code, { price: line.price });
  return { ...priced, ticket: priced.ticket.map((one) => (one.code === code ? { ...one, price: null } : one)) };
}

/** The days that waited for a price are completed, and the receipts with them. */
function complete(shop: Shop, code: string, price: Cents | null, cost: Cents | null): Shop {
  const fill = (tally: Tally): Tally => ({
    ...tally,
    ...(price !== null && tally.unpriced && { money: tally.money + tally.unpriced * price, unpriced: 0 }),
    ...(cost !== null && tally.uncosted && { cost: tally.cost + tally.uncosted * cost, uncosted: 0 }),
    ...(cost !== null && tally.unpaid && { spent: tally.spent + tally.unpaid * cost, unpaid: 0 }),
  });
  const known = (lots: Lot[]) => (cost === null ? lots : stock.tidy(lots.map((lot) => (lot.cost === null ? { ...lot, cost } : lot))));
  const isWaiting = Object.values(shop.sales).some((day) => day[code]?.unpriced || day[code]?.uncosted || day[code]?.unpaid);
  return {
    ...withProducts(shop, (products) =>
      products.map((product) => (product.code === code ? { ...product, lots: known(product.lots) } : product)),
    ),
    sales: isWaiting
      ? Object.fromEntries(
          Object.entries(shop.sales).map(([day, tallies]) => [day, tallies[code] ? { ...tallies, [code]: fill(tallies[code]) } : tallies]),
        )
      : shop.sales,
    receipts: shop.receipts.map((receipt) => ({
      ...receipt,
      lines: receipt.lines.map((line) => (line.code === code ? { ...line, tally: fill(line.tally), lots: known(line.lots) } : line)),
    })),
  };
}

/** New prices for the days to come. What is on the shelf keeps what was paid for it. */
export function setPrices(shop: Shop, code: string, prices: { price?: Cents | null; cost?: Cents | null }): Shop {
  const product = find(shop, code);
  if (!product) return shop;
  const { price = product.price, cost = product.cost } = prices;
  // Another price begins: nothing has been bought at it yet.
  const trail = cost === product.cost || product.cost === null ? product.trail : {};
  const priced = withProducts(shop, (products) => stock.replace(products, { ...product, price, cost, ...(trail && { trail }) }));
  return complete(priced, code, price, cost);
}

/** The price paid was typed wrong at the last delivery: what is left of it, what was sold of it, and what was paid are corrected. */
export function correctCost(shop: Shop, code: string, cost: Cents): Shop {
  const product = find(shop, code);
  if (!product || product.cost === null) return setPrices(shop, code, { cost });
  const wrong = product.cost;
  const change = cost - wrong;
  const right = (lots: Lot[]) => stock.tidy(lots.map((lot) => (lot.cost === wrong ? { ...lot, cost } : lot)));
  const sales = Object.entries(product.trail ?? {}).reduce(
    (now, [day, { bought, sold, lost }]) =>
      now[day]?.[code] ? write(now, day, code, { ...NOTHING, cost: sold * change, lostMoney: lost * change, spent: bought * change }) : now,
    shop.sales,
  );
  return {
    ...withProducts(shop, (products) => stock.replace(products, { ...product, cost, lots: right(product.lots) })),
    sales,
    receipts: shop.receipts.map((receipt) => ({
      ...receipt,
      lines: receipt.lines.map((line) =>
        line.code === code
          ? { ...line, tally: { ...line.tally, cost: line.tally.cost + atLastPrice(line.lots, product) * change }, lots: right(line.lots) }
          : line,
      ),
    })),
  };
}

/** A date corrected on the shelf is also corrected on the receipts: a sale taken back must not bring the wrong one again. */
export const redate = (shop: Shop, code: string, dates: stock.Redated[]): Shop => ({
  ...withProducts(shop, (products) => stock.redate(products, code, dates)),
  receipts: shop.receipts.map((receipt) => ({
    ...receipt,
    lines: receipt.lines.map((line) => (line.code === code ? { ...line, lots: stock.redateLots(line.lots, dates) } : line)),
  })),
});

export type Received = { code: string; n: number; until: Day | null; cost: Cents | null };

/** What comes in is written with what it cost, and keeps that price until it is sold. */
export function receive(shop: Shop, { code, n, until, cost: newCost }: Received, today: Day): Shop {
  const product = find(shop, code);
  if (!product) return shop;
  const cost = newCost ?? product.cost;
  const known = complete(shop, code, null, cost);
  return {
    ...withProducts(known, (products) =>
      stock
        .receive(products, code, n, until, cost)
        .map((one) =>
          one.code === code ? follow({ ...one, cost, ...(cost !== product.cost && { trail: {} }) }, today, { bought: n }) : one,
        ),
    ),
    sales: n
      ? write(known.sales, today, code, { ...NOTHING, bought: n, spent: n * (cost ?? 0), unpaid: cost === null ? n : 0 })
      : known.sales,
  };
}
/** Everything that was ordered from a supplier. What did not come is no longer waited for. */
export const deliver = (shop: Shop, lines: Received[], today: Day): Shop => lines.reduce((now, line) => receive(now, line, today), shop);
/** The supplier was short of something, and will bring the rest. */
export const expectRest = (shop: Shop, missing: Record<string, number>, due: Day): Shop =>
  withProducts(shop, (products) => stock.markOrdered(products, missing, due));

/** A product found on the shelf in the middle of a sale: it was there already, nothing was bought today. */
export const discover = (shop: Shop, product: Product, n: number, until: Day | null): Shop =>
  withProducts(shop, (products) => stock.receive(stock.add(products, product), product.code, n, until, product.cost));

const lose = (shop: Shop, code: string, today: Day, n: number): Shop => {
  const product = find(shop, code);
  if (!product || !n) return shop;
  const { product: left, taken } = stock.take(product, n);
  return {
    ...withProducts(shop, (products) => stock.replace(products, follow(left, today, { lost: atLastPrice(taken, product) }))),
    sales: write(shop.sales, today, code, { ...NOTHING, lost: sum(taken, (lot) => lot.n), lostMoney: costOf(taken) }),
  };
};
/** Broken, stolen, given away. */
export const loseOne = (shop: Shop, code: string, today: Day): Shop => lose(shop, code, today, Math.min(1, countOf(shop, code)));
const countOf = (shop: Shop, code: string) => stock.count(find(shop, code) ?? ({ lots: [] as Lot[] } as Product));
/** The expired ones are the oldest: they are the first that would be taken. */
export const throwPast = (shop: Shop, code: string, today: Day): Shop => {
  const product = find(shop, code);
  return lose(shop, code, today, product ? stock.countPast(product, today) : 0);
};

/** A product that leaves the shop leaves the ticket too. Its past sales stay, under its name. */
export function removeProduct(shop: Shop, code: string): Shop {
  const product = find(shop, code);
  if (!product) return shop;
  const { name, sample } = product;
  return {
    ...withProducts(shop, (products) => stock.remove(products, code)),
    ticket: shop.ticket.filter((line) => line.code !== code),
    gone: { ...shop.gone, [code]: { name, ...(sample && { sample }) } },
  };
}

/** From a day on, or as if it had always been so when the first number was a mistake. */
export const setRent = (shop: Shop, month: Cents | null, from: Day): Shop => ({
  ...shop,
  rents: [...shop.rents.filter((rent) => rent.from < from), ...(month === null && from === ALWAYS ? [] : [{ from, month: month ?? 0 }])],
});
/** What a month costs today. Null when nobody has said. */
export const rentOf = (rents: Rent[]): Cents | null => rents.at(-1)?.month ?? null;
