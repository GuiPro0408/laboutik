import { describe, expect, it } from 'vitest';
import { forget, keepShop, openStore, readShop, type Store } from './storage';
import { addDays } from './days';
import { sampleShop } from './samples';
import { ALWAYS, EMPTY, NOTHING, type Shop } from './shop';
import type { Product } from './stock';

const memory = (start: Record<string, string> = {}): Store => {
  const kept = new Map(Object.entries(start));
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  };
};
const soap: Product = {
  code: '2000952716644',
  name: null,
  sample: 'savon',
  photo: null,
  price: null,
  cost: null,
  since: '2026-01-01',
  isDated: false,
  shelf: 10,
  supplier: 'filao',
  ordered: null,
  lots: [{ n: 9, until: null, cost: null }],
};

const TODAY = '2027-01-01';
const tally = { ...NOTHING, sold: 2, money: 7_000, cost: 5_200 };

describe('what the browser remembers', () => {
  it('gives back the shop as it was', () => {
    const store = memory();
    const shop: Shop = {
      products: [soap, { ...soap, code: '2000902704363', ordered: { n: 4, due: '2027-01-07' }, price: 5_500, cost: 4_200 }],
      sales: { [TODAY]: { [soap.code]: tally } },
      rents: [{ from: ALWAYS, month: 450_000 }],
      ticket: [{ code: soap.code, n: 3, price: 3_000 }],
      receipts: [{ id: 1, day: TODAY, at: '14:05', lines: [{ code: soap.code, tally, lots: soap.lots }] }],
      gone: { '96385074': { name: 'Gato pima' } },
    };
    keepShop(store, shop);
    expect(readShop(store, TODAY)).toEqual(shop);
    forget(store);
    expect(readShop(store, TODAY)).toBeNull();
  });
  it('drops what it cannot read, piece by piece', () => {
    expect(readShop(memory({ 'laboutik:shop': '{oops' }), TODAY)).toBeNull();
    const products = [soap, { ...soap, code: 12 }, { ...soap, shelf: -4 }, { ...soap, lots: [{ n: 'x', until: null, cost: null }] }, { ...soap, ordered: 4 }, { ...soap, price: 'free' }, null]; // prettier-ignore
    const sales = { [TODAY]: { a: tally, b: { sold: 'x' } }, yesterday: { a: tally }, '2026-12-31': null };
    expect(
      readShop(
        memory({ 'laboutik:shop': JSON.stringify({ products, sales, rents: [4], ticket: ['x'], receipts: [{ id: 1 }], gone: 4 }) }),
        TODAY,
      ),
    ).toEqual({
      ...EMPTY,
      products: [soap],
      sales: { [TODAY]: { a: tally } },
    });
  });
  it('opens the shop of last week: one rent, no buying price on the lots, and accounts with a column less', () => {
    const { unpaid: _unpaid, ...short } = tally;
    const old = { products: [{ ...soap, cost: 2_600, lots: [{ n: 9, until: null }] }], sales: { [TODAY]: { a: short } }, fixed: 450_000, ticket: [{ code: soap.code, day: TODAY, taken: [null] }] }; // prettier-ignore
    expect(readShop(memory({ 'laboutik:shop': JSON.stringify(old) }), TODAY)).toEqual({
      ...EMPTY,
      products: [{ ...soap, cost: 2_600, lots: [{ n: 9, until: null, cost: 2_600 }] }],
      sales: { [TODAY]: { a: tally } },
      rents: [{ from: ALWAYS, month: 450_000 }],
    });
  });
  it('says that nothing is kept when the browser forbids it', () => {
    expect(keepShop(openStore(), EMPTY)).toBe('nothing');
    expect(readShop(openStore(), TODAY)).toBeNull();
  });
  it('still opens the shop of someone who tried the first version, with the prices and the past of the demo', () => {
    const { price: _price, cost: _cost, since: _since, isDated: _isDated, ...rest } = soap;
    const old = { ...rest, lots: [{ n: 9, until: null }] };
    const demo = sampleShop(TODAY);
    const opened = readShop(memory({ 'laboutik:shop': JSON.stringify([old, { ...old, code: '96385074', name: 'Gato pima' }]) }), TODAY)!;
    expect(opened.products).toEqual([
      { ...soap, price: 3_500, cost: 2_600, since: TODAY, lots: [{ n: 9, until: null, cost: 2_600 }] },
      { ...soap, code: '96385074', name: 'Gato pima', price: null, cost: null, since: TODAY },
    ]);
    expect([opened.sales, opened.rents, opened.ticket]).toEqual([demo.sales, demo.rents, []]);
  });
  it('gives up the photos before giving up the stock', () => {
    const kept = new Map<string, string>();
    const small: Store = {
      getItem: (key) => kept.get(key) ?? null,
      removeItem: () => {},
      setItem: (key, value) => {
        if (value.length > 600) throw new DOMException('full', 'QuotaExceededError');
        kept.set(key, value);
      },
    };
    expect(keepShop(small, { ...EMPTY, products: [{ ...soap, photo: `data:image/jpeg;base64,${'A'.repeat(2000)}` }] })).toBe(
      'without photos',
    );
    expect(readShop(small, TODAY)?.products).toEqual([soap]);
  });
  it('forgets what is older than thirteen months', () => {
    const store = memory();
    const days = Array.from({ length: 500 }, (_, i) => addDays(TODAY, -i));
    keepShop(store, { ...EMPTY, sales: Object.fromEntries(days.map((day) => [day, { a: tally }])) });
    const kept = Object.keys(readShop(store, TODAY)!.sales);
    expect([kept.length, kept.at(-1)]).toEqual([400, TODAY]);
  });
});
