import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, weekdayOf } from './days';
import { composeOrder, suggest, whatsappLink } from './order';
import { lastDays } from './report';
import { sampleShop } from './samples';
import { NOTHING, receive, sell, type Shop } from './shop';
import { countGood, markOrdered, nextRound, type Product } from './stock';

const base: Product = {
  code: '1',
  name: 'Savon bleu',
  photo: null,
  price: null,
  cost: null,
  since: '2026-01-01',
  isDated: false,
  shelf: 16,
  supplier: 'filao',
  ordered: null,
  lots: [{ n: 4, until: null, cost: null }],
};

describe('the order', () => {
  it('suggests what fills the low shelves', () => {
    const products = [
      base,
      { ...base, code: '2', lots: [{ n: 12, until: null, cost: null }] },
      { ...base, code: '3', ordered: { n: 5, due: '2027-01-07' } },
    ];
    expect(suggest({ products, sales: {} }, '2027-01-01')).toEqual({ '1': 12 });
  });
  const steady = (sold: number) => Object.fromEntries(lastDays('2026-12-31', 14).map((day) => [day, { '1': { ...NOTHING, sold } }]));
  const at = (n: number, shelf = 40) => ({ ...base, shelf, lots: [{ n, until: null, cost: null }] });
  it('and what would be empty before the supplier comes twice', () => {
    // On a Friday, Filao comes in six days, then in thirteen. At two a day, 24 will be 12 on that Thursday.
    expect(suggest({ products: [at(24)], sales: steady(2) }, '2027-01-01')).toEqual({ '1': 28 });
    expect(suggest({ products: [at(28)], sales: steady(2) }, '2027-01-01')).toEqual({});
  });
  it('for a whole week, even when the shelf holds less', () => {
    // Ten a day, and seven days until the next round, plus one in hand.
    expect(suggest({ products: [at(5, 24)], sales: steady(10) }, '2027-01-01')).toEqual({ '1': 80 });
  });
  it('does not count what has expired', () => {
    const old = { ...base, lots: [{ n: 14, until: '2026-12-31', cost: null }] };
    expect(suggest({ products: [old], sales: {} }, '2027-01-01')).toEqual({ '1': 16 });
  });
  it.each(['the day before each supplier comes', 'every Monday'])('keeps the shelves full when it is followed %s', (when) => {
    const start = '2027-01-04';
    const days = Array.from({ length: 35 }, (_, i) => addDays(start, i));
    // The demo knows what its customers will ask for: the same draw for the same day.
    const asked = sampleShop(addDays(start, 36)).sales;
    let shop: Shop = sampleShop(start);
    let wanted = 0;
    let missed = 0;
    for (const today of days) {
      for (const { code, ordered } of shop.products)
        if (ordered?.due === today) shop = receive(shop, { code, n: ordered.n, until: null, cost: null }, today);
      for (const { code } of shop.products) {
        const n = asked[today]?.[code]?.sold ?? 0;
        const there = countGood(
          shop.products.find((one) => one.code === code)!,
          today,
        );
        // The first week, one lives with what the shop had.
        if (today >= addDays(start, 7)) {
          wanted += n;
          missed += Math.max(0, n - there);
        }
        shop = sell(shop, [{ code, n: Math.min(n, there), price: null }], { today, at: '12:00' });
      }
      const needed = suggest(shop, today);
      for (const supplier of ['filao', 'letchi'] as const) {
        const due = nextRound(supplier, today);
        const isDay = when === 'every Monday' ? weekdayOf(today) === 1 : daysBetween(today, due) === 1;
        const mine = Object.fromEntries(
          shop.products.filter((one) => one.supplier === supplier && needed[one.code]).map((one) => [one.code, needed[one.code]!]),
        );
        if (isDay) shop = { ...shop, products: markOrdered(shop.products, mine, due) };
      }
    }
    expect(wanted).toBeGreaterThan(1_500);
    expect(missed / wanted).toBeLessThan(0.02);
  });
  it('writes the message, without the lines at zero', () => {
    const lines = [
      { name: 'Savon bleu', n: 12 },
      { name: 'Thé vanille', n: 0 },
    ];
    expect(composeOrder(lines, '2027-01-07', 'fr')).toBe(
      'Bonjour, voici la commande de la Boutique Flamboyant pour jeudi 7 janvier\u00a0:\n12 × Savon bleu\nMerci\u00a0!\n\n(Démonstration\u00a0: cette boutique n’existe pas.)',
    );
    expect(composeOrder(lines, '2027-01-02', 'en')).toBe(
      'Hello, here is the order of Boutique Flamboyant for Saturday 2 January:\n12 × Savon bleu\nThank you!\n\n(Demo: this shop does not exist.)',
    );
  });
  it('survives half an emoji', () => {
    expect(() => whatsappLink('Jam \ud83c')).not.toThrow();
  });
  it('keeps the lines and the accents in the link', () => {
    expect(new URL(whatsappLink('a\né & b')).searchParams.get('text')).toBe('a\né & b');
  });
});
