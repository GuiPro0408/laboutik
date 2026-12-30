import { daysBetween, sayFullDay, type Day, type Locale } from './days';
import { paceOf } from './report';
import type { Sales, Shop } from './shop';
import { countGood, isLow, nextRound, type Product } from './stock';

/**
 * How many to buy, so that nothing is missing until the supplier comes a second time. What will be
 * sold before the first delivery is counted too: a shelf that is full today will not be on that day.
 * Zero when there is enough, or when some is already on its way.
 */
export function toBuy(product: Product, sales: Sales, today: Day): number {
  if (product.ordered) return 0;
  const good = countGood(product, today);
  const pace = paceOf(product, sales, today) ?? 0;
  const due = nextRound(product.supplier, today);
  const after = nextRound(product.supplier, due);
  if (!isLow(product, today) && good >= pace * daysBetween(today, after)) return 0;
  const left = Math.max(0, Math.floor(good - pace * daysBetween(today, due)));
  // One day in hand: a good Saturday is worth more than an ordinary day.
  const needed = Math.ceil(pace * (daysBetween(due, after) + 1));
  return Math.max(1, Math.max(needed, product.shelf) - left);
}
/** What to buy, by code. */
export const suggest = ({ products, sales }: Pick<Shop, 'products' | 'sales'>, today: Day): Record<string, number> =>
  Object.fromEntries(products.map((product) => [product.code, toBuy(product, sales, today)] as const).filter(([, n]) => n > 0));

/** The message the shopkeeper sends from their own WhatsApp. Nothing goes through a server. */
export function composeOrder(lines: { name: string; n: number }[], due: Day, locale: Locale): string {
  // Never "tomorrow": nobody knows when the message will be read.
  const when = sayFullDay(due, locale);
  const list = lines.filter(({ n }) => n > 0).map(({ name, n }) => `${n} × ${name}`);
  return locale === 'fr'
    ? [
        `Bonjour, voici la commande de la Boutique Flamboyant pour ${when}\u00a0:`,
        ...list,
        'Merci\u00a0!',
        '',
        '(Démonstration\u00a0: cette boutique n’existe pas.)',
      ].join('\n')
    : [`Hello, here is the order of Boutique Flamboyant for ${when}:`, ...list, 'Thank you!', '', '(Demo: this shop does not exist.)'].join(
        '\n',
      );
}

/** No number: WhatsApp asks who to send it to. The suppliers are made up. */
export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text.toWellFormed?.() ?? text)}`;
