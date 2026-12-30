import { addDays, sayFullDay, type Day, type Locale } from '../lib/days';
import { roundRupees } from '../lib/money';
import { account, byDay, lastDays, totals, usualDay, type Period } from '../lib/report';
import type { Shop } from '../lib/shop';
import type { Texts } from '../lib/texts';
import { Choice } from '../ui/choice';
import { SalesChart } from './chart';

/** Does the shop earn money? One sentence, then the sales drawn day by day. */
export function ReportLead({
  shop,
  today,
  period,
  locale,
  texts,
  onPeriod,
}: {
  shop: Shop;
  today: Day;
  period: Period;
  locale: Locale;
  texts: Texts;
  onPeriod: (period: Period) => void;
}) {
  const words = texts.sales;
  const { sales } = shop;
  const { money, sold, result } = account(shop, lastDays(today, period));
  // The day is not over: nobody says yet whether it was a good one.
  const verdict = !money
    ? words.items(sold)
    : period === 1
      ? words.came(roundRupees(money, locale))
      : result < 0
        ? words.lostMoney(roundRupees(-result, locale))
        : words.earned(roundRupees(result, locale));
  const before = totals(sales, lastDays(addDays(today, -period), period)).money;
  const usual = usualDay(sales, today);
  const weekday = sayFullDay(today, locale).split(' ')[0]!;
  // One bar says nothing by itself: today is shown at the end of its week.
  const bars = byDay(sales, lastDays(today, Math.max(7, period)));

  return (
    <div className="sales-lead">
      {/* Another period is another sentence: it is said again. */}
      <h1 aria-live="polite">{words.state(verdict, period)}</h1>
      <p className="compared">
        {period === 1
          ? usual !== null && usual > 0 && words.usual(weekday, roundRupees(usual, locale))
          : before > 0 && words.before(roundRupees(money, locale), period, roundRupees(before, locale))}
      </p>
      <Choice
        name="period"
        legend={words.period}
        isLegendHidden
        options={(['1', '7', '30'] as const).map((one) => [one, words.periods[Number(one) as Period]] as const)}
        value={`${period}`}
        onChange={(one) => onPeriod(Number(one) as Period)}
      />
      <SalesChart key={period} bars={bars} today={today} isTodayOnly={period === 1} locale={locale} texts={texts} />
    </div>
  );
}
