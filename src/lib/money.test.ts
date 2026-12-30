import { describe, expect, it } from 'vitest';
import { readPrice, rupees, writePrice } from './money';

describe('money, in cents', () => {
  it('says rupees, and cents only when there are some', () => {
    expect(rupees(294_000, 'en')).toBe('Rs\u00a02,940');
    expect(rupees(1_250, 'en')).toBe('Rs\u00a012.50');
    expect(rupees(294_000, 'fr')).toMatch(/^Rs\u00a02\s940$/);
    expect(rupees(1_250, 'fr')).toBe('Rs\u00a012,50');
    expect(rupees(-5_000, 'en')).toBe('Rs\u00a0-50');
  });
  it('reads what people type, with a comma or a point', () => {
    expect(readPrice('12')).toBe(1_200);
    expect(readPrice(' 12,5 ')).toBe(1_250);
    expect(readPrice('1 250.05')).toBe(125_005);
    expect(readPrice('12 000 Rs')).toBe(1_200_000);
    expect(readPrice('Rs. 45')).toBe(4_500);
    expect(readPrice('')).toBeNull();
    for (const wrong of ['abc', '12.3456', '-3', '1,2,3']) expect(readPrice(wrong)).toBe('wrong');
  });
  it('writes a price back as it can be typed', () => {
    expect(writePrice(1_250, 'fr')).toBe('12,50');
    expect(writePrice(1_250, 'en')).toBe('12.50');
    expect(writePrice(1_200, 'en')).toBe('12');
    expect(writePrice(null, 'en')).toBe('');
  });
});
