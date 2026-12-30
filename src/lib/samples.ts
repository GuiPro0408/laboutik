import { addDays, weekdayOf, type Day } from './days';
import { ALWAYS, NOTHING, type Sales, type Shop } from './shop';
import { ROUNDS, type SupplierId } from './stock';

/** The products of the demo. Their codes start with 200, which is kept for shops: no real packet has them. */
const shop = [
  ['nouille', '2000137004139', 160, [[30, null]], 'filao', 1200, 900, 16],
  ['eau', '2000841202975', 140, [[26, null]], 'letchi', 3000, 2200, 14],
  ['huile', '2000419603586', 36, [[8, null]], 'filao', 9500, 8200, 3],
  ['savon', '2000952716644', 24, [[6, null]], 'filao', 3500, 2600, 1.6],
  [
    'yaourt',
    '2000623809156',
    80,
    [
      [32, 2],
      [14, 20],
    ],
    'letchi',
    2200,
    1700,
    8,
  ],
  [
    'biscuit',
    '2000718902465',
    60,
    [
      [34, 9],
      [8, 40],
    ],
    'filao',
    2800,
    2100,
    2.5,
  ],
  [
    'the',
    '2000902704363',
    12,
    [
      [6, 6],
      [5, 60],
    ],
    'filao',
    5500,
    4200,
    0.07,
  ],
  ['lait', '2000275408318', 90, [[52, 45]], 'letchi', 6200, 5400, 9],
  ['riz', '2000364107795', 60, [[44, null]], 'filao', 7500, 6300, 5],
  ['sardine', '2000589301220', 60, [[54, null]], 'filao', 4800, 3800, 4],
  ['soda', '2000196505844', 150, [[98, null]], 'letchi', 3000, 2200, 15],
] as const satisfies [
  sample: string,
  code: string,
  shelf: number,
  /** How many, and for how many days they are still good. */
  lots: [n: number, days: number | null][],
  supplier: SupplierId,
  price: number,
  cost: number,
  soldEveryDay: number,
][];

export type SampleId = (typeof shop)[number][0] | 'confiture';

/** In the box, but not in the shop yet: what a new product looks like. */
export const NEWCOMER = { sample: 'confiture', code: '2000461809530', shelf: 12, supplier: 'filao', price: 11_000, cost: 8_600 } as const;

/** Sundays are quiet, and Saturdays are not. */
const WEEK = [0.35, 0.9, 0.9, 1, 1.05, 1.25, 1.5];
const HISTORY = 60;
/** A few yogurts and biscuits past their date, some days ago. */
const THROWN: Partial<Record<SampleId, [daysAgo: number, n: number]>> = { yaourt: [6, 5], biscuit: [17, 4] };

/** Always the same draw for the same day and the same product: the demo tells one story, not a new one each time. */
function draw(day: Day, code: string): number {
  let seed = 2166136261;
  for (const letter of day + code) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  seed ^= seed >>> 15;
  return ((Math.imul(seed, 2246822507) ^ (seed >>> 13)) >>> 0) / 4294967296;
}

/** Two months of sales, up to the middle of today. Each supplier comes once a week, and brings what was sold since. */
function sampleSales(today: Day): Sales {
  const days = Array.from({ length: HISTORY }, (_, i) => addDays(today, i - HISTORY + 1));
  const sales: Sales = {};
  for (const [sample, code, , , supplier, price, cost, soldEveryDay] of shop) {
    const [daysAgo, thrown] = THROWN[sample] ?? [];
    let toReplace = 0;
    for (const day of days) {
      const wanted = soldEveryDay * WEEK[weekdayOf(day)]! * (0.6 + 0.8 * draw(day, code)) * (day === today ? 0.6 : 1);
      const sold = Math.floor(wanted + draw(code, day));
      const lost = daysAgo !== undefined && day === addDays(today, -daysAgo) ? (thrown ?? 0) : 0;
      const bought = day !== today && weekdayOf(day) === ROUNDS[supplier] ? toReplace : 0;
      toReplace += sold + lost - bought;
      if (sold || lost || bought)
        (sales[day] ??= {})[code] = {
          ...NOTHING,
          sold,
          money: sold * price,
          cost: sold * cost,
          lost,
          lostMoney: lost * cost,
          bought,
          spent: bought * cost,
        };
    }
  }
  return sales;
}

export const sampleShop = (today: Day): Shop => ({
  products: shop.map(([sample, code, shelf, lots, supplier, price, cost]) => ({
    code,
    name: null,
    sample,
    photo: null,
    price,
    cost,
    since: addDays(today, -200),
    isDated: lots.some(([, days]) => days !== null),
    shelf,
    lots: lots.map(([n, days]) => ({ n, until: days === null ? null : addDays(today, days), cost })),
    supplier,
    ordered: null,
  })),
  sales: sampleSales(today),
  rents: [{ from: ALWAYS, month: 750_000 }],
  ticket: [],
  receipts: [],
  gone: {},
});

/** What the demo knows about one of its products: where it comes from, and what it is worth. */
export function factsOf(code: string): { supplier: SupplierId; shelf: number; price: number; cost: number } | null {
  if (code === NEWCOMER.code) return NEWCOMER;
  const line = shop.find((one) => one[1] === code);
  return line ? { supplier: line[4], shelf: line[2], price: line[5], cost: line[6] } : null;
}
export const sampleOf = (code: string): SampleId | null =>
  code === NEWCOMER.code ? NEWCOMER.sample : (shop.find((line) => line[1] === code)?.[0] ?? null);
/** What the visitor finds in the delivery box when they have no packet at hand. */
export const DELIVERY: SampleId[] = ['confiture', 'eau', 'nouille', 'lait'];
export const codeOf = (sample: SampleId) => (sample === NEWCOMER.sample ? NEWCOMER.code : shop.find((line) => line[0] === sample)![1]);
