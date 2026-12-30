import { daysBetween, sayDay, sayWeekday, type Day, type Locale } from './days';
import type { Look } from './look';
import { count, firstDate, nextRound, ROUNDS, type Product, type SupplierId } from './stock';
import type { Texts } from './texts';

/** Accents and capitals do not count: "the" finds "Thé". */
export const plain = (words: string) => words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const suppliers = Object.keys(ROUNDS) as SupplierId[];

export const nameOf = (product: Partial<Pick<Product, 'name' | 'sample'>>, texts: Texts) =>
  product.name ?? (product.sample ? texts.names[product.sample] : '');
export const whenComes = (supplier: SupplierId, today: Day, locale: Locale) => sayWeekday(nextRound(supplier, today), today, locale);

/** The one thing worth saying about a product, under its name. `null` when nothing presses. */
export function newsOf(
  product: Product,
  { place, past, risk, good, left, buy }: Look,
  today: Day,
  locale: Locale,
  texts: Texts,
): { text: string; isUrgent: boolean } | null {
  const words = texts.product;
  const all = count(product);
  /** How many are concerned, said only when it is not all of them. */
  const some = (n: number) => (n < all ? n : undefined);
  if (place === 'past') return { text: words.past(sayDay(firstDate(product)!, locale), some(past)), isUrgent: true };
  if (place === 'late') return { text: words.late(product.ordered!.n, sayDay(product.ordered!.due, locale)), isUrgent: true };
  if (risk && place === 'soon')
    return { text: words.expires(sayDay(risk.until, locale), daysBetween(today, risk.until), some(risk.n)), isUrgent: true };
  if (place === 'coming') {
    const coming = words.coming(product.ordered!.n, sayWeekday(product.ordered!.due, today, locale));
    return { text: good ? coming : `${words.empty}, ${coming}`, isUrgent: !good };
  }
  // Not low yet, but it will not last until the next deliveries.
  if (place === 'fine' && buy > 0 && left !== null) return { text: texts.sales.endsIn(left), isUrgent: false };
  return null;
}
