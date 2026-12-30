import { sayPeriod, type Day, type Locale } from './days';
import { rupees, whole } from './money';
import type { Account } from './report';
import type { Sales } from './shop';

const headings: Record<Locale, string[]> = {
  en: ['Day', 'Product', 'Code', 'Sold', 'Sales (Rs)', 'Before rent (Rs)', 'Lost', 'Losses (Rs)', 'Received', 'Purchases (Rs)'],
  fr: ['Jour', 'Produit', 'Code', 'Vendus', 'Ventes (Rs)', 'Avant loyer (Rs)', 'Perdus', 'Pertes (Rs)', 'Reçus', 'Achats (Rs)'],
};

/** One line per product and per day, for a spreadsheet. A French one expects semicolons and commas. */
export function toCsv(sales: Sales, days: Day[], nameOf: (code: string) => string, locale: Locale): string {
  const [separator, point] = locale === 'fr' ? [';', ','] : [',', '.'];
  const money = (cents: number) => (cents / 100).toFixed(2).replace('.', point);
  const text = (value: string) => {
    // A name that begins like a formula would be run by the spreadsheet.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[";,\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const lines = days.flatMap((day) =>
    Object.entries(sales[day] ?? {}).map(
      ([code, { sold, money: sum, cost, unpriced, uncosted, unpaid, lost, lostMoney, bought, spent }]) => [
        day,
        text(nameOf(code)),
        code,
        sold,
        money(sum),
        // Nobody knows yet: an empty cell is better than a wrong number.
        unpriced || uncosted ? '' : money(sum - cost - lostMoney),
        lost,
        money(lostMoney),
        bought,
        unpaid ? '' : money(spent),
      ],
    ),
  );
  // The first character tells Excel that the accents are in UTF-8.
  return `\ufeff${[headings[locale], ...lines].map((line) => `${line.join(separator)}\r\n`).join('')}`;
}

const words = {
  en: {
    sales: 'Sales',

    cost: 'Cost of these items',
    lost: 'Losses',
    fixed: 'Rent and bills',
    result: 'Result',
    toEarn: 'Still to earn for today’s rent',
    best: 'Best sellers',
    lacking: 'Careful, this is incomplete. Missing',
  },
  fr: {
    sales: 'Ventes',

    cost: 'Coût de ces articles',
    lost: 'Pertes',
    fixed: 'Loyer et factures',
    result: 'Résultat',
    toEarn: 'Encore à gagner pour le loyer du jour',
    best: 'Mieux vendus',
    lacking: 'Attention, ce bilan est incomplet. Il manque',
  },
} as const;

const sayItems = (n: number, locale: Locale) =>
  `${whole(n, locale)} ${locale === 'fr' ? 'article' : 'item'}${n === 1 || (n === 0 && locale === 'fr') ? '' : 's'}`;

/** The report as a message, for a partner or for oneself. */
export function composeReport(
  from: Day,
  to: Day,
  { sold, money, cost, lostMoney, fixed, result }: Account,
  best: { name: string; money: number }[],
  /** What is not known, and makes the result wrong. */
  lacking: string[],
  locale: Locale,
  /** The day is not over: nothing is lost yet. */
  isToday = false,
): string {
  const say = words[locale];
  const isFrench = locale === 'fr';
  const line = (label: string, value: string) => `${label}${isFrench ? '\u00a0' : ''}: ${value}`;
  const left = rupees(Math.abs(result), locale);
  return [
    `Boutique Flamboyant, ${sayPeriod(from, to, locale)}`,
    line(say.sales, `${rupees(money, locale)} (${sayItems(sold, locale)})`),
    cost > 0 && line(say.cost, rupees(cost, locale)),
    lostMoney > 0 && line(say.lost, rupees(lostMoney, locale)),
    fixed > 0 && line(say.fixed, rupees(fixed, locale)),
    isToday && result < 0
      ? line(say.toEarn, left)
      : line(say.result, isFrench ? `${result < 0 ? 'perte' : 'gain'} de ${left}` : `${left} ${result < 0 ? 'lost' : 'earned'}`),
    best.length > 0 && line(say.best, best.map(({ name, money: sum }) => `${name} (${rupees(sum, locale)})`).join(', ')),
    lacking.length > 0 && line(say.lacking, lacking.join(', ')),
    '',
    isFrench ? '(Démonstration\u00a0: cette boutique n’existe pas.)' : '(Demo: this shop does not exist.)',
  ]
    .filter((part) => part !== false)
    .join('\n');
}
