import { addDays, daysBetween, type Day } from './days';
import { toBuy } from './order';
import { daysLeft, paceOf } from './report';
import type { Sales, Shop } from './shop';
import { comingOf, countGood, countPast, isLow, lateOf, type Product } from './stock';

/** The products are said once each, in the first place that suits them: what presses most is on top. */
export const PLACES = ['past', 'late', 'low', 'soon', 'coming', 'fine'] as const;
export type Place = (typeof PLACES)[number];
/** What there is to know about a product today. Every screen reads it here, so that two screens never disagree. */
export type Look = {
  place: Place;
  /** What can still be sold, and what has expired. */
  good: number;
  past: number;
  /** The first date that will come before everything is sold, and how many carry it. */
  risk: { n: number; until: Day } | null;
  /** How many days the shelf will last. Null for what does not sell. */
  left: number | null;
  /** How many to buy. */
  buy: number;
};

/** How long before its date a product begins to be watched, in days. */
const WATCHED = 10;

/** Fresh milk that sells well is not a worry: only what will still be there on its last evening is. */
function riskOf(product: Product, sales: Sales, today: Day): Look['risk'] {
  const pace = paceOf(product, sales, today) ?? 0;
  let before = 0;
  for (const until of new Set(product.lots.map((lot) => lot.until))) {
    if (until === null || until > addDays(today, WATCHED)) return null;
    if (until < today) continue;
    const n = product.lots.reduce((all, lot) => all + (lot.until === until ? lot.n : 0), 0);
    before += n;
    if (before > pace * (daysBetween(today, until) + 1)) return { n, until };
  }
  return null;
}

export function lookAt(product: Product, sales: Sales, today: Day): Look {
  const past = countPast(product, today);
  const risk = riskOf(product, sales, today);
  const place: Place = past
    ? 'past'
    : lateOf(product, today)
      ? 'late'
      : isLow(product, today)
        ? 'low'
        : risk
          ? 'soon'
          : comingOf(product, today)
            ? 'coming'
            : 'fine';
  return {
    place,
    past,
    risk,
    good: countGood(product, today),
    left: daysLeft(product, sales, today),
    buy: toBuy(product, sales, today),
  };
}
export const lookAll = ({ products, sales }: Pick<Shop, 'products' | 'sales'>, today: Day): Record<string, Look> =>
  Object.fromEntries(products.map((product) => [product.code, lookAt(product, sales, today)]));
