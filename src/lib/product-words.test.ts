import { describe, expect, it } from 'vitest';
import { addDays } from './days';
import { lookAt } from './look';
import { newsOf } from './product-words';
import { sampleShop } from './samples';
import type { Product } from './stock';
import { texts } from './texts';

const TODAY = '2026-12-30';
const yogurt = sampleShop(TODAY).products.find(({ sample }) => sample === 'yaourt')!;
/** Nothing has been sold for two weeks: whatever has a date is at risk. */
const news = (product: Product, locale: 'en' | 'fr') => newsOf(product, lookAt(product, {}, TODAY), TODAY, locale, texts[locale]);
const said = (until: string, locale: 'en' | 'fr') => news({ ...yogurt, shelf: 6, lots: [{ n: 3, until, cost: null }] }, locale);

describe('the date printed on the packets', () => {
  it('says that it is the day it expires, and how long is left', () => {
    expect(said('2027-01-03', 'fr')).toEqual({ text: 'Périme le 3 janvier, dans\u00a04\u00a0jours', isUrgent: true });
    expect(said('2027-01-03', 'en')).toEqual({ text: 'Expires 3 January, in\u00a04\u00a0days', isUrgent: true });
  });
  it('can still be sold on the day itself', () => {
    expect([said(TODAY, 'fr')?.text, said(TODAY, 'en')?.text]).toEqual(['Périme aujourd’hui', 'Expires today']);
    expect([said(addDays(TODAY, 1), 'fr')?.text, said(addDays(TODAY, 1), 'en')?.text]).toEqual(['Périme demain', 'Expires tomorrow']);
  });
  it('says how many when it is not all of them', () => {
    const some = (first: string, n: number, locale: 'en' | 'fr') =>
      news(
        {
          ...yogurt,
          shelf: 6,
          lots: [
            { n, until: first, cost: null },
            { n: 6, until: '2027-02-20', cost: null },
          ],
        },
        locale,
      )?.text;
    expect([some('2027-01-01', 6, 'fr'), some('2027-01-01', 1, 'fr')]).toEqual([
      '6 périment le 1er janvier, dans\u00a02\u00a0jours',
      '1 périme le 1er janvier, dans\u00a02\u00a0jours',
    ]);
    expect([some(TODAY, 6, 'en'), some('2026-12-29', 6, 'en')]).toEqual(['6 expire today', '6 expired since 29 December']);
  });
  it('is past on the day after, and says nothing when it is far away', () => {
    expect(said(addDays(TODAY, -1), 'fr')).toEqual({ text: 'Périmé depuis le 29 décembre', isUrgent: true });
    expect(said(addDays(TODAY, 11), 'fr')).toBeNull();
  });
});
