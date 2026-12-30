import { describe, expect, it } from 'vitest';
import { bars, isCode, isOwnCode, ownCode, tidyCode } from './codes';

describe('the digits under the bars', () => {
  it('accepts a code whose last digit is right', () => {
    for (const code of ['5449000000996', '2000461809530', '96385074', '036000291452']) expect(isCode(code)).toBe(true);
  });
  it('refuses a mistyped code, and anything else', () => {
    for (const code of ['5449000000997', '96385075', '123', '', 'abcdefghijklm', '54490000009961']) expect(isCode(code)).toBe(false);
  });
  it('reads what people type: spaces, dashes', () => {
    expect(tidyCode(' 5 449000-000996 ')).toBe('5449000000996');
  });
  it('gives American codes the zero they share with ours', () => {
    expect(tidyCode('036000291452')).toBe('0036000291452');
  });
});

describe('the bars themselves', () => {
  /** What a scanner sees: 1 for a black module. */
  const modules = (code: string) => {
    const { width, runs } = bars(code);
    const seen = Array.from({ length: width }, () => '0');
    for (const [from, count] of runs) for (let i = 0; i < count; i++) seen[from + i] = '1';
    return seen.join('');
  };
  it('draws a known EAN-13', () => {
    expect(modules('5901234123457')).toBe(
      '10100010110100111011001100100110111101001110101010110011011011001000010101110010011101000100101',
    );
  });
  it('draws a known EAN-8', () => {
    expect(modules('96385074')).toBe('1010001011010111101111010110111010101001110111001010001001011100101');
  });
});

describe('what has no barcode', () => {
  it('gets a number of the shop, that nothing else carries', () => {
    const first = ownCode([]);
    const second = ownCode([first]);
    expect([isCode(first), isCode(second), isOwnCode(first), first === second]).toEqual([true, true, true, false]);
    expect(isOwnCode('3017620422003')).toBe(false);
  });
});
