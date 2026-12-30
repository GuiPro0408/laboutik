import { addDays, daysBetween, type Day } from './days';
import { addTallies, NOTHING, type Sales, type Shop, type Tally } from './shop';
import { count, countGood, type Product } from './stock';

export type Period = 1 | 7 | 30;

/** The pace of a product is that of the last two weeks. */
const PACE = 14;
const MONTH = 30;
/** How many items a day. Null for what does not sell, or came today. */
export function paceOf({ code, since }: Product, sales: Sales, today: Day): number | null {
  const age = Math.min(PACE, daysBetween(since, today));
  if (age < 1) return null;
  return soldOf(sales, code, lastDays(addDays(today, -1), age)) / age || null;
}

/** The last days, today included, the oldest first. */
export const lastDays = (today: Day, n: number): Day[] => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));

const sum = (tallies: Tally[]) => tallies.reduce(addTallies, NOTHING);
export const totals = (sales: Sales, days: Day[]): Tally => sum(days.flatMap((day) => Object.values(sales[day] ?? {})));
export const byDay = (sales: Sales, days: Day[]) => days.map((day) => ({ day, ...totals(sales, [day]) }));
const soldOf = (sales: Sales, code: string, days: Day[]) => days.reduce((total, day) => total + (sales[day]?.[code]?.sold ?? 0), 0);

/** What the same day of the week usually brings in, over a month. Null when nobody knows yet. */
export function usualDay(sales: Sales, today: Day): number | null {
  const same = [7, 14, 21, 28].map((ago) => addDays(today, -ago)).filter((day) => sales[day]);
  return same.length ? Math.round(totals(sales, same).money / same.length) : null;
}

export function bestSellers(sales: Sales, days: Day[], limit: number): (Tally & { code: string })[] {
  const byCode = new Map<string, Tally>();
  for (const day of days)
    for (const [code, tally] of Object.entries(sales[day] ?? {})) byCode.set(code, addTallies(byCode.get(code) ?? NOTHING, tally));
  return [...byCode]
    .map(([code, tally]) => ({ code, ...tally }))
    .filter(({ sold }) => sold > 0)
    .sort((a, b) => b.money - a.money || b.sold - a.sold)
    .slice(0, limit);
}

/** How many whole days the shelf will last at this pace. Null for what does not sell. */
export function daysLeft(product: Product, sales: Sales, today: Day): number | null {
  const pace = paceOf(product, sales, today);
  return pace && Math.floor(countGood(product, today) / pace);
}

/** On the shelf for two weeks at least, and for two months still at this pace. A recent product is judged on its own days. */
export const sleepers = ({ products, sales }: Pick<Shop, 'products' | 'sales'>, today: Day) =>
  products
    .filter((product) => count(product) > 0 && daysBetween(product.since, today) >= PACE)
    .map((product) => {
      const days = Math.min(MONTH, daysBetween(product.since, today));
      return { product, days, sold: soldOf(sales, product.code, lastDays(today, days)) };
    })
    .filter(({ product, days, sold }) => (sold / days) * 60 < count(product));

/** What was paid for everything on the shelves. */
export const stockValue = (products: Product[]) =>
  products.reduce((total, { lots }) => total + lots.reduce((all, { n, cost }) => all + n * (cost ?? 0), 0), 0);

/** The top of the chart: a round number of rupees, in cents. */
export function roundTop(cents: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, cents / 100))));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((one) => one * unit * 100 >= cents) ?? 10;
  return step * unit * 100;
}

export type Account = {
  sold: number;
  money: number;
  /** What the items sold had cost. */
  cost: number;
  lost: number;
  lostMoney: number;
  fixed: number;
  result: number;
  /** What was paid to the suppliers: most of it is still on the shelves. */
  spent: number;
};

/** From what came in to what is left. */
export function account({ sales, rents }: Pick<Shop, 'sales' | 'rents'>, days: Day[]): Account {
  const { sold, money, cost, lost, lostMoney, spent } = totals(sales, days);
  const share = Math.round(days.reduce((all, day) => all + (rents.findLast(({ from }) => from <= day)?.month ?? 0), 0) / MONTH);
  return { sold, money, cost, lost, lostMoney, fixed: share, result: money - cost - lostMoney - share, spent };
}
