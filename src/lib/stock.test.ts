import { describe, expect, it } from 'vitest';
import {
  add,
  cancelOrder,
  comingOf,
  count,
  countAgain,
  countGood,
  countPast,
  edit,
  isLow,
  lateOf,
  level,
  markOrdered,
  receive,
  redate,
  remove,
  setCount,
  take,
  throwPast,
  type Product,
  MAX,
} from './stock';

const TODAY = '2027-01-01';
const yogurt: Product = {
  code: '1',
  name: 'Yogurt',
  photo: null,
  price: null,
  cost: null,
  since: '2026-01-01',
  isDated: false,
  shelf: 20,
  supplier: 'letchi',
  ordered: null,
  lots: [
    { n: 4, until: '2027-01-03', cost: null },
    { n: 8, until: '2027-02-01', cost: null },
  ],
};
const soap: Product = {
  code: '2',
  name: 'Soap',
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
const at = (products: Product[], code: string) => products.find((product) => product.code === code)!;

describe('taking items from the shelf', () => {
  it('begins with the oldest, and says which ones have gone', () => {
    const { product, taken } = take(yogurt, 6);
    expect(product.lots).toEqual([{ n: 6, until: '2027-02-01', cost: null }]);
    expect(taken).toEqual([
      { n: 4, until: '2027-01-03', cost: null },
      { n: 2, until: '2027-02-01', cost: null },
    ]);
  });
  it('takes what has a date before what has none', () => {
    const mixed = receive([soap], '2', 2, '2027-01-05', null);
    expect(take(at(mixed, '2'), 1).taken).toEqual([{ n: 1, until: '2027-01-05', cost: null }]);
  });
  it('never goes below zero', () => {
    const { product, taken } = take(soap, 12);
    expect([count(product), taken]).toEqual([0, [{ n: 9, until: null, cost: null }]]);
  });
  it('keeps apart what was not paid the same price', () => {
    const products = receive([soap], '2', 5, null, 900);
    expect(at(products, '2').lots).toEqual([
      { n: 9, until: null, cost: null },
      { n: 5, until: null, cost: 900 },
    ]);
  });
});

describe('counting by hand', () => {
  it('takes the oldest away, or adds to the newest, until the number is right', () => {
    expect(at(setCount([yogurt], '1', 5), '1').lots).toEqual([{ n: 5, until: '2027-02-01', cost: null }]);
    expect(at(setCount([yogurt], '1', 15), '1').lots).toEqual([
      { n: 4, until: '2027-01-03', cost: null },
      { n: 11, until: '2027-02-01', cost: null },
    ]);
    expect(at(setCount([{ ...soap, lots: [] }], '2', 3), '2').lots).toEqual([{ n: 3, until: null, cost: null }]);
    expect(at(setCount([soap], '2', 0), '2').lots).toEqual([]);
  });
  it('compares a number corrected twice with the first one, and keeps the dates', () => {
    const first = countAgain(yogurt, 120);
    expect([count(first.product), first.counted.missing]).toEqual([120, []]);
    const second = countAgain(first.product, 10, first.counted);
    expect(second.product.lots).toEqual([
      { n: 2, until: '2027-01-03', cost: null },
      { n: 8, until: '2027-02-01', cost: null },
    ]);
    expect(second.counted.missing).toEqual([{ n: 2, until: '2027-01-03', cost: null }]);
    // Two were already missing, and nobody has said why: one more makes three.
    const sold = take(second.product, 1).product;
    expect(countAgain(sold, 8, second.counted).counted.missing.reduce((all, { n }) => all + n, 0)).toBe(3);
  });
  it('understands that an order has arrived, and that one more is not an order', () => {
    const waiting = { ...soap, lots: [{ n: 1, until: null, cost: null }], ordered: { n: 9, due: '2027-01-07' } };
    expect(at(setCount([waiting], '2', 2), '2').ordered).toEqual(waiting.ordered);
    expect(at(setCount([waiting], '2', 10), '2').ordered).toBeNull();
  });
});

describe('receiving', () => {
  it('puts packets of the same date together', () => {
    expect(at(receive([yogurt], '1', 5, '2027-02-01', null), '1').lots).toEqual([
      { n: 4, until: '2027-01-03', cost: null },
      { n: 13, until: '2027-02-01', cost: null },
    ]);
  });
  it('never holds more than what fits on the screen', () => {
    expect(count(at(receive(receive([soap], '2', MAX, null, null), '2', MAX, null, null), '2'))).toBe(MAX);
  });
  it('closes the order that was on its way', () => {
    expect(at(receive([{ ...yogurt, ordered: { n: 12, due: '2027-01-02' } }], '1', 12, null, null), '1').ordered).toBeNull();
  });
});

describe('what needs doing', () => {
  const onItsWay = { n: 7, due: '2027-01-07' };
  it('calls a shelf low under a third, but not while an order is on its way', () => {
    const low = { ...soap, lots: [{ n: 3, until: null, cost: null }] };
    expect(isLow(low, TODAY)).toBe(true);
    expect(isLow({ ...low, lots: [{ n: 4, until: null, cost: null }] }, TODAY)).toBe(false);
    expect(isLow({ ...low, ordered: onItsWay }, TODAY)).toBe(false);
    expect(isLow({ ...low, ordered: onItsWay }, '2027-01-07')).toBe(false);
  });
  it('says that an order is late, until someone says what became of it', () => {
    const waiting = { ...soap, lots: [], ordered: onItsWay };
    expect([comingOf(waiting, '2027-01-07'), lateOf(waiting, '2027-01-07')]).toEqual([onItsWay, null]);
    expect([comingOf(waiting, '2027-01-08'), lateOf(waiting, '2027-01-08')]).toEqual([null, onItsWay]);
    expect(isLow(waiting, '2027-01-08')).toBe(false);
    expect(isLow(at(cancelOrder([waiting], 'filao'), '2'), '2027-01-08')).toBe(true);
    expect(at(cancelOrder([waiting], 'letchi'), '2')).toBe(waiting);
  });
  it('does not count what has expired as stock', () => {
    const old = { ...yogurt, lots: [{ n: 12, until: '2026-12-31', cost: null }, { n: 5, until: TODAY, cost: null }] }; // prettier-ignore
    expect([count(old), countPast(old, TODAY), countGood(old, TODAY), isLow(old, TODAY)]).toEqual([17, 12, 5, true]);
  });
  it('fills the bars from 0 to 1, even when the shelf is overfull', () => {
    expect(level(yogurt)).toBe(0.6);
    expect(level({ ...soap, lots: [{ n: 40, until: null, cost: null }] })).toBe(1);
  });
  it('throws away what is past its date, and only that', () => {
    const products = throwPast(
      [
        {
          ...yogurt,
          lots: [
            { n: 4, until: '2026-12-31', cost: null },
            { n: 2, until: TODAY, cost: null },
            { n: 1, until: null, cost: null },
          ],
        },
      ],
      '1',
      TODAY,
    );
    expect(at(products, '1').lots).toEqual([
      { n: 2, until: TODAY, cost: null },
      { n: 1, until: null, cost: null },
    ]);
  });
});

describe('the products of the shop', () => {
  it('adds, changes, orders and removes', () => {
    let products = add([soap], yogurt);
    expect(products).toHaveLength(2);
    expect(add(products, yogurt)).toHaveLength(2);
    products = edit(products, '1', { name: 'Plain yogurt', shelf: 24 });
    expect(at(products, '1')).toMatchObject({ name: 'Plain yogurt', shelf: 24 });
    products = markOrdered(products, { '1': 12, '2': 0 }, '2027-01-07');
    expect(at(products, '1').ordered).toEqual({ n: 12, due: '2027-01-07' });
    expect(at(products, '2').ordered).toBeNull();
    expect(remove(products, '1')).toEqual([soap]);
  });
});

describe('a date read wrong', () => {
  const lots = (until: (string | null)[]) => until.map((day) => ({ n: 3, until: day, cost: null }));
  const shelf = [{ ...yogurt, isDated: true, lots: lots(['2027-01-05', '2027-01-20']) }];
  const after = (dates: Parameters<typeof redate>[2]) => redate(shelf, '1', dates)[0]!;
  it('is corrected for its packets only, and the closest stays first', () => {
    expect(after([{ from: '2027-01-05', to: '2027-02-05' }]).lots).toEqual(lots(['2027-01-20', '2027-02-05']));
  });
  it('puts together the packets that now carry the same date', () => {
    expect(after([{ from: '2027-01-05', to: '2027-01-20' }]).lots).toEqual([{ n: 6, until: '2027-01-20', cost: null }]);
  });
  it('can swap two dates', () => {
    const [first] = shelf;
    const uneven = [
      {
        ...first!,
        lots: [
          { n: 1, until: '2027-01-05', cost: null },
          { n: 4, until: '2027-01-20', cost: null },
        ],
      },
    ];
    const swapped = redate(uneven, '1', [
      { from: '2027-01-05', to: '2027-01-20' },
      { from: '2027-01-20', to: '2027-01-05' },
    ]);
    expect(swapped[0]!.lots).toEqual([
      { n: 4, until: '2027-01-05', cost: null },
      { n: 1, until: '2027-01-20', cost: null },
    ]);
  });
  it('tells whether the next delivery has to be asked for its date', () => {
    expect(
      after([
        { from: '2027-01-05', to: null },
        { from: '2027-01-20', to: null },
      ]),
    ).toMatchObject({ lots: [{ n: 6, until: null, cost: null }], isDated: false });
    expect(redate([{ ...yogurt, lots: lots([null]) }], '1', [{ from: null, to: '2027-03-01' }])[0]!.isDated).toBe(true);
  });
  it('changes nothing when nothing was corrected, or when the packets are gone', () => {
    expect(after([])).toBe(shelf[0]);
    expect(after([{ from: '2026-12-01', to: '2027-03-01' }]).lots).toEqual(shelf[0]!.lots);
  });
});
