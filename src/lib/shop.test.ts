import { describe, expect, it } from 'vitest';
import {
  ALWAYS,
  clearTicket,
  correctCost,
  correctCount,
  deliver,
  discover,
  EMPTY,
  expectRest,
  finish,
  keepPrice,
  loseOne,
  NOTHING,
  priceAtCounter,
  receive,
  redate,
  removeProduct,
  rentOf,
  ring,
  sell,
  sellMissing,
  setPrices,
  setRent,
  takeBack,
  throwPast,
  unring,
  type Shop,
} from './shop';
import { count, type Product } from './stock';

const TODAY = '2027-01-01';
const NOW = { today: TODAY, at: '14:05' };
const tea: Product = {
  code: '1',
  name: 'Tea',
  photo: null,
  shelf: 12,
  supplier: 'filao',
  ordered: null,
  price: 5_500,
  cost: 4_200,
  since: '2026-01-01',
  isDated: false,
  lots: [{ n: 11, until: null, cost: 4_200 }],
};
const shop = (product: Partial<Product> = {}): Shop => ({ ...EMPTY, products: [{ ...tea, ...product }] });
const todayOf = ({ sales }: Shop) => sales[TODAY]?.['1'];
const left = (now: Shop) => count(now.products[0]!);
const twice = (now: Shop) => ring(ring(now, '1'), '1');
const one = (now: Shop, n = 1, price: number | null = null) => sell(now, [{ code: '1', n, price }], NOW);

describe('a customer at the counter', () => {
  it('has bought nothing until the sale is finished', () => {
    const now = twice(shop());
    expect(now.ticket).toEqual([{ code: '1', n: 2, price: null }]);
    expect([left(now), now.sales]).toEqual([11, {}]);
    const done = finish(now, NOW);
    expect(left(done)).toBe(9);
    expect(todayOf(done)).toEqual({ ...NOTHING, sold: 2, money: 11_000, cost: 8_400 });
    expect(done.ticket).toEqual([]);
  });
  it('may change their mind, or leave without buying', () => {
    expect(unring(twice(shop()), '1').ticket).toEqual([{ code: '1', n: 1, price: null }]);
    expect(unring(ring(shop(), '1'), '1').ticket).toEqual([]);
    // The line waits at zero while there are others: a second press must not take the one below.
    const both = ring(ring({ ...EMPTY, products: [tea, { ...tea, code: '2' }] }, '1'), '2');
    expect(unring(unring(both, '2'), '2').ticket.map(({ code, n }) => [code, n])).toEqual([['2', 0], ['1', 1]]); // prettier-ignore
    expect(ring(both, '1', true).ticket.map(({ code, n }) => [code, n])).toEqual([['2', 1], ['1', 2]]); // prettier-ignore
    expect(ring(unring(both, '2'), '1').ticket.map(({ code }) => code)).toEqual(['1']);
    expect(finish(unring(both, '2'), NOW).receipts[0]!.lines.map(({ code }) => code)).toEqual(['1']);
    expect(clearTicket(twice(shop()))).toEqual(shop());
  });
  it('may hold an item from a shelf that was said to be empty', () => {
    const now = finish(ring(shop({ lots: [] }), '1'), NOW);
    expect(left(now)).toBe(0);
    expect(todayOf(now)).toMatchObject({ sold: 1, money: 5_500, cost: 4_200 });
  });
  it('gives a missing price to the shop, for good', () => {
    const now = priceAtCounter(twice(shop({ price: null })), '1', 5_500);
    expect(now.products[0]!.price).toBe(5_500);
    expect(todayOf(finish(now, NOW))).toMatchObject({ sold: 2, money: 11_000, unpriced: 0 });
  });
  it('may get a price of their own, and the next one pays that of the shop', () => {
    const agreed = priceAtCounter(twice(shop()), '1', 5_000);
    expect(agreed.products[0]!.price).toBe(5_500);
    const done = finish(agreed, NOW);
    expect(todayOf(done)).toMatchObject({ sold: 2, money: 10_000 });
    expect(todayOf(finish(ring(done, '1'), NOW))).toMatchObject({ sold: 3, money: 15_500 });
    // Typing the price of the shop again takes the favour away.
    expect(priceAtCounter(agreed, '1', 5_500).ticket).toEqual([{ code: '1', n: 2, price: null }]);
  });
  it('unless the shopkeeper keeps that price', () => {
    const kept = keepPrice(priceAtCounter(twice(shop()), '1', 5_000), '1');
    expect(kept.products[0]!.price).toBe(5_000);
    expect(kept.ticket).toEqual([{ code: '1', n: 2, price: null }]);
  });
});

describe('the sales of the day', () => {
  const dated = shop({
    lots: [
      { n: 1, until: '2027-01-03', cost: 4_000 },
      { n: 5, until: '2027-02-01', cost: 4_200 },
    ],
  });
  it('are written one by one, the last one first', () => {
    const now = one(one(shop()), 3);
    expect(now.receipts.map(({ id, at, lines }) => [id, at, lines[0]!.tally.sold])).toEqual([[2, '14:05', 3], [1, '14:05', 1]]); // prettier-ignore
  });
  it('can be taken back, even when others came after: each item returns to its own date and price', () => {
    const now = takeBack(one(one(dated, 2)), 1);
    expect(now.products[0]!.lots).toEqual([
      { n: 1, until: '2027-01-03', cost: 4_000 },
      { n: 4, until: '2027-02-01', cost: 4_200 },
    ]);
    expect(todayOf(now)).toEqual({ ...NOTHING, sold: 1, money: 5_500, cost: 4_200 });
    expect(now.receipts.map(({ id }) => id)).toEqual([2]);
    expect(takeBack(now, 99)).toBe(now);
  });
  it('do not put on an empty shelf what nobody had counted', () => {
    expect(left(takeBack(one(shop({ lots: [] }), 3), 1))).toBe(0);
  });
  it('are taken back whole, even when a price came later', () => {
    const now = setPrices(one(shop({ price: null, cost: null, lots: [{ n: 4, until: null, cost: null }] })), '1', {
      price: 900,
      cost: 600,
    });
    expect(todayOf(now)).toMatchObject({ money: 900, cost: 600 });
    expect(todayOf(takeBack(now, 1))).toEqual(NOTHING);
    expect(takeBack(now, 1).products[0]!.lots).toEqual([{ n: 4, until: null, cost: 600 }]);
  });
  it('start again the next morning', () => {
    const now = sell(one(shop()), [{ code: '1', n: 1, price: null }], { today: '2027-01-02', at: '08:00' });
    expect(now.receipts.map(({ id, day }) => [id, day])).toEqual([[1, '2027-01-02']]);
  });
  it('follow a date that was corrected in the meantime', () => {
    const now = redate(one(dated), '1', [{ from: '2027-01-03', to: '2027-03-03' }]);
    expect(takeBack(now, 1).products[0]!.lots.map(({ until }) => until)).toEqual(['2027-02-01', '2027-03-03']);
  });
});

describe('what the items had cost', () => {
  const two = receive(shop(), { code: '1', n: 10, until: null, cost: 6_000 }, TODAY);
  it('is what was paid for them, and not the price of the last delivery', () => {
    // Eleven at Rs 42, then four of the ten at Rs 60.
    expect(todayOf(one(two, 15))).toMatchObject({ sold: 15, cost: 11 * 4_200 + 4 * 6_000 });
    expect(two.products[0]!.cost).toBe(6_000);
  });
  it('is corrected for the last delivery only', () => {
    expect(correctCost(two, '1', 5_000).products[0]!.lots).toEqual([
      { n: 11, until: null, cost: 4_200 },
      { n: 10, until: null, cost: 5_000 },
    ]);
  });
});

describe('a price typed wrong at a delivery', () => {
  const paid = (now: Shop) => {
    const { cost, spent, lostMoney } = todayOf(now)!;
    return { cost, spent, lostMoney };
  };
  // Ten at Rs 300 instead of Rs 30, four sold, one broken.
  const wrong = loseOne(one(receive(shop({ lots: [] }), { code: '1', n: 10, until: null, cost: 30_000 }, TODAY), 4), '1', TODAY);
  it('is corrected wherever it was written', () => {
    expect(paid(wrong)).toEqual({ cost: 120_000, spent: 300_000, lostMoney: 30_000 });
    const right = correctCost(wrong, '1', 3_000);
    expect(paid(right)).toEqual({ cost: 12_000, spent: 30_000, lostMoney: 3_000 });
    expect(right.products[0]).toMatchObject({ cost: 3_000, lots: [{ n: 5, until: null, cost: 3_000 }] });
    // The sale that is taken back brings items at the right price, and leaves nothing behind.
    const back = takeBack(right, 1);
    expect(paid(back)).toEqual({ cost: 0, spent: 30_000, lostMoney: 3_000 });
    expect(back.products[0]!.lots).toEqual([{ n: 9, until: null, cost: 3_000 }]);
    // And corrected once more, after that.
    expect(paid(correctCost(back, '1', 4_000))).toEqual({ cost: 0, spent: 40_000, lostMoney: 4_000 });
  });
  it('does not touch what was paid before', () => {
    const now = correctCost(one(receive(shop(), { code: '1', n: 10, until: null, cost: 30_000 }, TODAY), 13), '1', 3_000);
    expect(paid(now)).toEqual({ cost: 11 * 4_200 + 2 * 3_000, spent: 30_000, lostMoney: 0 });
  });
  it('is not what happens when the supplier has a new price', () => {
    const now = setPrices(wrong, '1', { cost: 31_000 });
    expect(paid(now)).toEqual(paid(wrong));
    expect(now.products[0]!.lots).toEqual([{ n: 5, until: null, cost: 30_000 }]);
    // Nothing has been bought at that price yet: correcting it changes no account.
    expect(paid(correctCost(now, '1', 32_000))).toEqual(paid(wrong));
  });
});

describe('items that come back', () => {
  it('are the first to leave again: they were the oldest', () => {
    const start = receive(shop({ lots: [] }), { code: '1', n: 4, until: null, cost: 1_000 }, TODAY);
    const later = receive(one(start, 4), { code: '1', n: 10, until: null, cost: 4_000 }, TODAY);
    expect(takeBack(later, 1).products[0]!.lots.map(({ cost }) => cost)).toEqual([1_000, 4_000]);
  });
});

describe('prices given later', () => {
  it('complete the days that waited for them, and leave the others alone', () => {
    const start = shop({ price: 1_000, cost: null, lots: [{ n: 11, until: null, cost: null }] });
    const first = sell(start, [{ code: '1', n: 1, price: null }], { today: '2026-12-31', at: '10:00' });
    expect(first.sales['2026-12-31']!['1']).toMatchObject({ money: 1_000, cost: 0, uncosted: 1 });
    const now = one(setPrices(first, '1', { price: 2_000, cost: 600 }));
    expect(now.sales['2026-12-31']!['1']).toEqual({ ...NOTHING, sold: 1, money: 1_000, cost: 600 });
    expect(todayOf(now)).toEqual({ ...NOTHING, sold: 1, money: 2_000, cost: 600 });
  });
  it('complete what was paid to the supplier too', () => {
    const blind = receive(shop({ cost: null, lots: [] }), { code: '1', n: 50, until: null, cost: null }, TODAY);
    expect(todayOf(blind)).toMatchObject({ bought: 50, spent: 0, unpaid: 50 });
    expect(todayOf(setPrices(blind, '1', { cost: 80 }))).toEqual({ ...NOTHING, bought: 50, spent: 4_000 });
  });
});

describe('counting by hand', () => {
  it('corrects the shelf, and sells nothing by itself', () => {
    const now = correctCount(shop(), '1', 4);
    expect([left(now), now.sales]).toEqual([4, {}]);
  });
  it('sells what was missing once someone says so, even later', () => {
    const counted = one(correctCount(shop(), '1', 4));
    const now = sellMissing(counted, '1', [{ n: 7, until: null, cost: 4_200 }], NOW);
    expect(left(now)).toBe(3);
    expect(todayOf(now)).toMatchObject({ sold: 8, money: 44_000, cost: 33_600 });
  });
});

describe('buying', () => {
  it('fills the shelf, and writes down what was paid', () => {
    const now = receive(shop(), { code: '1', n: 10, until: null, cost: 4_500 }, TODAY);
    expect(left(now)).toBe(21);
    expect(todayOf(now)).toEqual({ ...NOTHING, bought: 10, spent: 45_000 });
  });
  it('keeps the old price when nobody gives a new one', () => {
    const now = receive(shop(), { code: '1', n: 10, until: null, cost: null }, TODAY);
    expect(now.products[0]!.lots).toEqual([{ n: 21, until: null, cost: 4_200 }]);
    expect(todayOf(now)).toMatchObject({ bought: 10, spent: 42_000 });
  });
  it('remembers that a product carries dates, even once it is sold out', () => {
    const now = receive(shop({ lots: [] }), { code: '1', n: 1, until: '2027-02-01', cost: null }, TODAY);
    expect(one(now).products[0]).toMatchObject({ lots: [], isDated: true });
  });
  it('takes a whole delivery at once, and can still wait for the rest', () => {
    const start: Shop = { ...EMPTY, products: [{ ...tea, ordered: { n: 5, due: TODAY } }, { ...tea, code: '2', ordered: { n: 4, due: TODAY } }] }; // prettier-ignore
    const now = deliver(start, [{ code: '1', n: 3, until: null, cost: null }, { code: '2', n: 0, until: null, cost: null }], TODAY); // prettier-ignore
    expect(now.products.map(count)).toEqual([14, 11]);
    expect(now.products.map(({ ordered }) => ordered)).toEqual([null, null]);
    expect(now.sales[TODAY]!['2']).toBeUndefined();
    const waiting = expectRest(now, { '1': 2, '2': 4 }, '2027-01-07');
    expect(waiting.products.map(({ ordered }) => ordered?.n)).toEqual([2, 4]);
  });
  it('is not what happens when a product is found in the middle of a sale', () => {
    const now = discover(EMPTY, { ...tea, lots: [] }, 3, null);
    expect(now.products[0]!.lots).toEqual([{ n: 3, until: null, cost: 4_200 }]);
    expect(now.sales).toEqual({});
  });
});

describe('what is lost, and what leaves', () => {
  it('counts for what it cost', () => {
    expect(todayOf(loseOne(shop(), '1', TODAY))).toEqual({ ...NOTHING, lost: 1, lostMoney: 4_200 });
    expect(loseOne(shop({ lots: [] }), '1', TODAY).sales).toEqual({});
  });
  it('and so does what has expired', () => {
    const old = shop({ lots: [{ n: 3, until: '2026-12-30', cost: 4_000 }, { n: 5, until: '2027-02-01', cost: 4_200 }] }); // prettier-ignore
    const now = throwPast(old, '1', TODAY);
    expect(left(now)).toBe(5);
    expect(todayOf(now)).toMatchObject({ sold: 0, lost: 3, lostMoney: 12_000 });
  });
  it('a product that is removed leaves the ticket, not the accounts, which still know its name', () => {
    const now = removeProduct(ring(one(shop()), '1'), '1');
    expect([now.products, now.ticket]).toEqual([[], []]);
    expect(todayOf(now)).toMatchObject({ sold: 1 });
    expect(now.gone).toEqual({ '1': { name: 'Tea' } });
  });
});

describe('the rent', () => {
  it('changes from a day on, and the past keeps the one it had', () => {
    const first = setRent(EMPTY, 450_000, ALWAYS);
    const higher = setRent(first, 900_000, TODAY);
    expect(higher.rents).toEqual([{ from: ALWAYS, month: 450_000 }, { from: TODAY, month: 900_000 }]); // prettier-ignore
    expect(rentOf(higher.rents)).toBe(900_000);
    // Corrected twice in the day: only the last one counts. Or it was wrong since the beginning.
    expect(setRent(higher, 800_000, TODAY).rents).toHaveLength(2);
    expect(setRent(higher, 800_000, ALWAYS).rents).toEqual([{ from: ALWAYS, month: 800_000 }]);
    expect(setRent(higher, null, ALWAYS).rents).toEqual([]);
  });
});
