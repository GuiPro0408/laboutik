import type { Locale } from './days';

/** Amounts are whole numbers of cents: 0.1 + 0.2 never makes 0.30000000000000004 rupees. */
export type Cents = number;

const tags: Record<Locale, string> = { en: 'en-GB', fr: 'fr-FR' };
const digits = (cents: Cents, locale: Locale, decimals: number) =>
  // The narrow space of French disappears in tight letters: a full one keeps the thousands apart.
  (cents / 100)
    .toLocaleString(tags[locale], { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    .replace(/\u202f/g, '\u00a0');

export const rupees = (cents: Cents, locale: Locale) => `Rs\u00a0${digits(cents, locale, cents % 100 ? 2 : 0)}`;
/** For a total, where nobody reads the cents. */
export const roundRupees = (cents: Cents, locale: Locale) => `Rs\u00a0${digits(cents, locale, 0)}`;

export const whole = (n: number, locale: Locale) => digits(n * 100, locale, 0);

/** "12", "12.5" or "12,50". Null when nothing is typed. */
export function readPrice(typed: string): Cents | null | 'wrong' {
  const tidy = typed
    .replace(/\s|rs\.?/gi, '')
    // "1,000" is a thousand rupees for an English reader, and nobody writes three decimals.
    .replace(/[.,](?=\d{3}(?!\d))/g, '')
    .replace(',', '.');
  if (!tidy) return null;
  return /^\d{1,7}(\.\d{1,2})?$/.test(tidy) ? Math.round(Number(tidy) * 100) : 'wrong';
}
export function writePrice(cents: Cents | null, locale: Locale): string {
  if (cents === null) return '';
  const plain = cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
  return locale === 'fr' ? plain.replace('.', ',') : plain;
}
