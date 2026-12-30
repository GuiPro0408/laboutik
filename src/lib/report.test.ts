import { describe, expect, it } from 'vitest';
import { account, bestSellers, byDay, daysLeft, lastDays, roundTop, sleepers, stockValue, totals, usualDay } from './report';
import { ALWAYS, NOTHING, type Sales } from './shop';
import type { Product } from './stock';

const TODAY = '2027-01-08';
const tally = (sold: number, money = sold * 1_000) => ({ ...NOTHING, sold, money, cost: sold * 800 });
const product = (code: string, n: number, more: Partial<Product> = {}): Product => ({
  code,
  name: code,
  photo: null,
  shelf: 20,
  supplier: 'filao',
  ordered: null,
  price: 1_000,
  cost: 800,
  since: '2026-01-01',
  isDated: false,
  lots: n ? [{ n, until: null, cost: more.cost === undefined ? 800 : more.cost }] : [],
  ...more,
});
const every = (days: string[], code: string, sold: number): Sales => Object.fromEntries(days.map((day) => [day, { [code]: tally(sold) }]));

describe('the report', () => {
  it('counts back from today', () => {
    expect(lastDays(TODAY, 3)).toEqual(['2027-01-06', '2027-01-07', '2027-01-08']);
  });
  it('adds up a period, and tells one day from the next', () => {
    const sales: Sales = { '2027-01-07': { a: tally(2), b: tally(1) }, '2027-01-08': { a: { ...tally(3), lost: 2, lostMoney: 1_600 } } };
    expect(totals(sales, lastDays(TODAY, 2))).toEqual({ ...NOTHING, sold: 6, money: 6_000, cost: 4_800, lost: 2, lostMoney: 1_600 });
    expect(byDay(sales, lastDays(TODAY, 3)).map(({ day, money }) => [day, money])).toEqual([
      ['2027-01-06', 0],
      ['2027-01-07', 3_000],
      ['2027-01-08', 3_000],
    ]);
  });
  it('knows a usual Friday: the four before, without the days when nothing was written', () => {
    const sales: Sales = { '2027-01-01': { a: tally(4) }, '2026-12-25': { a: tally(2) }, '2027-01-07': { a: tally(50) } };
    expect(usualDay(sales, TODAY)).toBe(3_000);
    expect(usualDay({}, TODAY)).toBeNull();
  });
  it('ranks by what it brings in, or by number when there is no price', () => {
    const sales: Sales = { [TODAY]: { a: tally(1, 9_000), b: tally(5, 5_000), c: { ...tally(0), lost: 4 } } };
    expect(bestSellers(sales, [TODAY], 5).map(({ code }) => code)).toEqual(['a', 'b']);
    const priceless: Sales = { [TODAY]: { a: tally(1, 0), b: tally(5, 0) } };
    expect(bestSellers(priceless, [TODAY], 1).map(({ code }) => code)).toEqual(['b']);
  });
});

describe('is the shop earning money?', () => {
  const always = (month: number) => [{ from: ALWAYS, month }];
  const sales: Sales = {
    [TODAY]: { a: { ...NOTHING, sold: 10, money: 100_000, cost: 75_000, lost: 1, lostMoney: 2_000, bought: 5, spent: 40_000 } },
  };
  it('takes away what the items cost, what was lost, and the share of the rent', () => {
    expect(account({ sales, rents: always(300_000) }, lastDays(TODAY, 1))).toEqual({
      sold: 10,
      money: 100_000,
      cost: 75_000,
      lost: 1,
      lostMoney: 2_000,
      fixed: 10_000,
      result: 13_000,
      spent: 40_000,
    });
  });
  it('says so when it loses some', () => {
    expect(account({ sales, rents: always(900_000) }, lastDays(TODAY, 1)).result).toBe(-7_000);
    expect(account({ sales, rents: [] }, lastDays(TODAY, 30))).toMatchObject({ fixed: 0, result: 23_000 });
  });
});

describe('a rent that has changed', () => {
  it('counts for each day what it was on that day', () => {
    const rents = [{ from: ALWAYS, month: 450_000 }, { from: '2027-01-08', month: 900_000 }]; // prettier-ignore
    expect(account({ sales: {}, rents }, lastDays(TODAY, 7)).fixed).toBe(6 * 15_000 + 30_000);
  });
});

describe('the scale of the chart', () => {
  it('ends on a round number, just above the best day', () => {
    expect([0, 90, 71_100, 183_700, 210_200, 260_000].map(roundTop)).toEqual([100, 100, 80_000, 200_000, 250_000, 300_000]);
  });
});

describe('looking ahead', () => {
  const pace = every(lastDays('2027-01-07', 14), 'a', 4);
  it('says for how many days there is enough, at the pace of two weeks', () => {
    expect(daysLeft(product('a', 10), pace, TODAY)).toBe(2);
    expect(daysLeft(product('a', 3), pace, TODAY)).toBe(0);
    expect(daysLeft(product('b', 10), pace, TODAY)).toBeNull();
  });
  it('does not blame a new product for the days before it came', () => {
    expect(daysLeft(product('a', 8, { since: '2027-01-06' }), every(['2027-01-06', '2027-01-07'], 'a', 4), TODAY)).toBe(2);
  });
  it('finds what sleeps on the shelf, but leaves two weeks to what has just come', () => {
    const shop = {
      products: [product('a', 10), product('b', 10), product('c', 0), product('d', 5, { since: '2027-01-02' })],
      sales: pace,
    };
    expect(sleepers(shop, TODAY).map(({ product: one, sold }) => [one.code, sold])).toEqual([['b', 0]]);
    // Three weeks old: five sold in twenty-one days is not nothing.
    const recent = { products: [product('a', 12, { since: '2026-12-18' })], sales: every(lastDays(TODAY, 21), 'a', 1) };
    expect(sleepers(recent, TODAY)).toEqual([]);
  });
  it('knows what the shelves are worth', () => {
    expect(stockValue([product('a', 10), product('b', 2, { cost: null })])).toBe(8_000);
  });
});
