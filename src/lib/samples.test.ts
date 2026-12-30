import { describe, expect, it } from 'vitest';
import { isCode } from './codes';
import { codeOf, DELIVERY, factsOf, NEWCOMER, sampleOf, sampleShop } from './samples';
import { lookAll, PLACES } from './look';
import { account, lastDays, sleepers, totals } from './report';
import { count } from './stock';

describe('the shop of the demo', () => {
  const { products: shop, sales } = sampleShop('2027-01-01');
  it('has real codes, that no real packet carries', () => {
    for (const code of [...shop.map((product) => product.code), NEWCOMER.code]) {
      expect(isCode(code)).toBe(true);
      expect(code).toMatch(/^200/);
    }
  });
  it('opens with something to do in each place, whatever the day of the week', () => {
    for (const day of ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']) {
      const places = Object.values(lookAll(sampleShop(day), day)).map(({ place }) => place);
      expect(PLACES.map((place) => places.filter((one) => one === place).length)).toEqual([0, 0, 4, 3, 0, 4]);
    }
    expect(shop.map(count)).toEqual([30, 26, 8, 6, 46, 42, 11, 52, 44, 54, 98]);
  });
  it('earns its living, like a small shop does', () => {
    const { money, result } = account(sampleShop('2027-01-01'), lastDays('2027-01-01', 30));
    expect(money).toBeGreaterThan(7_000_000);
    expect(result / money).toBeGreaterThan(0.08);
    expect(result / money).toBeLessThan(0.2);
  });
  it('has two months behind it, and always the same ones', () => {
    expect(Object.keys(sales)).toHaveLength(60);
    expect(sampleShop('2027-01-01').sales).toEqual(sales);
    const day = totals(sales, ['2026-12-31']);
    expect(day.money).toBeGreaterThan(50_000);
    expect(day.cost).toBeLessThan(day.money);
    // Each supplier brings on its day what was sold since the last time.
    expect(day.bought).toBeGreaterThan(40);
    expect(totals(sales, ['2026-12-30']).bought).toBe(0);
    // The tea waits on its shelf: there is something to say about what does not sell.
    expect(sleepers(sampleShop('2027-01-01'), '2027-01-01').map(({ product }) => product.sample)).toEqual(['the']);
  });
  it('knows its own prices, even for a product that was removed', () => {
    expect(factsOf(codeOf('eau'))).toEqual({ supplier: 'letchi', shelf: 140, price: 3_000, cost: 2_200 });
    expect(factsOf('5449000000996')).toBeNull();
  });
  it('knows its own codes', () => {
    for (const sample of DELIVERY) expect(sampleOf(codeOf(sample))).toBe(sample);
    expect(sampleOf('5449000000996')).toBeNull();
  });
});
