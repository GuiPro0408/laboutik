/** The left half of an EAN-13 mixes two alphabets: the mix says the first digit, which has no bars of its own. */
const MIX = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((digit) => [...digit].map((module) => (module === '1' ? '0' : '1')).join(''));
const G = R.map((digit) => [...digit].reverse().join(''));
const EDGE = '101';
const MIDDLE = '01010';

/** The last digit is computed from the others, so that a mistake is noticed. */
export function isCode(code: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const sum = [...code].reverse().reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
}

/** American packets carry 12 digits: the same code as ours, without its first zero. */
export function tidyCode(typed: string): string {
  const digits = typed.replace(/[\s-]/g, '');
  return digits.length === 12 ? `0${digits}` : digits;
}

/** Where the black bars are, `[from, width]`, on a drawing `width` modules wide. */
export function bars(code: string): { width: number; runs: [from: number, width: number][] } {
  const digits = [...code].map(Number);
  const pick = (table: string[], from: number, to: number) =>
    digits
      .slice(from, to)
      .map((digit) => table[digit]!)
      .join('');
  const drawing =
    digits.length === 8
      ? EDGE + pick(L, 0, 4) + MIDDLE + pick(R, 4, 8) + EDGE
      : EDGE + [...MIX[digits[0]!]!].map((side, i) => (side === 'L' ? L : G)[digits[i + 1]!]).join('') + MIDDLE + pick(R, 7, 13) + EDGE;

  return { width: drawing.length, runs: [...drawing.matchAll(/1+/g)].map((run) => [run.index, run[0].length]) };
}

/** The numbers that shops give themselves, for bread or loose sweets: no barcode in the world begins like this. */
const OWN = '290';
export const isOwnCode = (code: string) => code.startsWith(OWN);
/** The next free number of the shop, with its last digit as it should be. */
export function ownCode(taken: string[]): string {
  for (let i = 1; ; i++) {
    const start = OWN + String(i).padStart(9, '0');
    const code = Array.from({ length: 10 }, (_, last) => `${start}${last}`).find(isCode)!;
    if (!taken.includes(code)) return code;
  }
}
