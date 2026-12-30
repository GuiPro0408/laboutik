import type { ReactNode } from 'react';
import { sayFullDay, shortDay, shortWeekday, type Day, type Locale } from '../lib/days';
import { composeReport, toCsv } from '../lib/export';
import { roundRupees, rupees, whole, type Cents } from '../lib/money';
import { whatsappLink } from '../lib/order';
import { nameOf } from '../lib/product-words';
import { account, bestSellers, byDay, lastDays, sleepers, stockValue, type Period } from '../lib/report';
import { rentOf, type Shop } from '../lib/shop';
import { count, type Product } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Picture } from '../ui/picture';
import { AccountTable } from './account';

/** The numbers behind the sentence: what was earned and lost, what sells, what sleeps. */
export function ReportNumbers({
  shop,
  today,
  period,
  locale,
  texts,
  onOpen,
  onRent,
  onTakeBack,
}: {
  shop: Shop;
  today: Day;
  period: Period;
  locale: Locale;
  texts: Texts;
  onOpen: (code: string) => void;
  onRent: (month: Cents | null, isFromToday: boolean) => void;
  onTakeBack: (id: number, money: Cents, isBack: boolean) => void;
}) {
  const words = texts.sales;
  const { products, sales } = shop;
  const days = lastDays(today, period);
  const numbers = account(shop, days);
  const find = (code: string) => products.find((product) => product.code === code);
  const say = (code: string) => {
    const product = find(code);
    return product ? nameOf(product, texts) : words.gone(nameOf(shop.gone[code] ?? {}, texts));
  };

  const best = bestSellers(sales, days, 5);
  const most = best[0] && (best[0].money || best[0].sold);
  const asleep = sleepers(shop, today);
  /** What the accounts of the period are waiting for. */
  const lacking = products.flatMap(({ code }) =>
    (['price', 'cost'] as const)
      .filter((what) => days.some((day) => sales[day]?.[code]?.[what === 'price' ? 'unpriced' : 'uncosted']))
      .map((what) => ({ code, what: words.lacks(say(code), what) })),
  );
  const receipts = shop.receipts.filter(({ day }) => day === today);

  const download = () => {
    const address = URL.createObjectURL(new Blob([toCsv(sales, days, say, locale)], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: address, download: `laboutik-${words.file}-${days[0]}-${today}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(address), 10_000);
  };
  const message = composeReport(
    days[0]!,
    today,
    numbers,
    best.slice(0, 3).map(({ code, money }) => ({ name: say(code), money })),
    lacking.map(({ what }) => what),
    locale,
    period === 1,
  );

  return (
    <div className="numbers">
      <AccountTable account={numbers} month={rentOf(shop.rents)} isToday={period === 1} locale={locale} texts={texts} onRent={onRent} />
      <p className="account-notes">
        {words.paid(roundRupees(numbers.spent, locale))} {words.value(roundRupees(stockValue(products), locale))}
      </p>

      {lacking.length > 0 && (
        <p className="priceless">
          {words.noPrice}{' '}
          {lacking.map(({ code, what }) => (
            <button key={what} type="button" className="quiet" onClick={() => onOpen(code)}>
              {what}
            </button>
          ))}
        </p>
      )}

      {period === 1 && (
        <section aria-labelledby="numbers-today" className="receipts">
          <h2 id="numbers-today">{words.today}</h2>
          {receipts.length === 0 && <p>{words.noneYet}</p>}
          <ul>
            {receipts.map(({ id, at, lines }) => {
              const money = lines.reduce((all, { tally }) => all + tally.money, 0);
              return (
                <li key={id}>
                  <span>
                    {at} <small>{lines.map(({ code, tally }) => `${tally.sold} × ${say(code)}`).join(', ')}</small>
                  </span>
                  <b>{rupees(money, locale)}</b>
                  <button
                    type="button"
                    className="quiet"
                    aria-label={words.cancelThis(at)}
                    onClick={() =>
                      onTakeBack(
                        id,
                        money,
                        lines.every(({ code }) => find(code)),
                      )
                    }
                  >
                    {words.cancel}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="numbers-actions">
        <a className="button second" href={whatsappLink(message)} target="_blank" rel="noreferrer">
          {words.send}
        </a>
        <button type="button" className="button second" onClick={download}>
          {words.download}
        </button>
      </div>

      {best.length > 0 && (
        <Group id="best" title={words.best}>
          {best.map(({ code, sold: n, money: sum }) => (
            <Line key={code} product={find(code)} name={say(code)} note={words.sold(n)} locale={locale} onOpen={onOpen}>
              <span className="share" aria-hidden="true">
                <i style={{ width: `${((sum || n) / (most || 1)) * 100}%` }} />
              </span>
              {sum > 0 && <b>{roundRupees(sum, locale)}</b>}
            </Line>
          ))}
        </Group>
      )}
      {asleep.length > 0 && (
        <Group id="asleep" title={words.asleep}>
          {asleep.map(({ product, sold: n, days: over }) => (
            <Line
              key={product.code}
              product={product}
              name={nameOf(product, texts)}
              note={words.asleepFor(n, over, roundRupees(count(product) * (product.cost ?? 0), locale))}
              locale={locale}
              onOpen={onOpen}
            >
              <b>{count(product)}</b>
            </Line>
          ))}
        </Group>
      )}

      {period > 1 && (
        <section aria-labelledby="numbers-days">
          <h2 id="numbers-days">{words.byDay}</h2>
          <table>
            <thead>
              <tr>
                {words.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {byDay(sales, days)
                .reverse()
                .map((line) => (
                  <tr key={line.day}>
                    <th scope="row">
                      <span className="only-heard">{sayFullDay(line.day, locale)}</span>
                      <span aria-hidden="true">
                        {shortWeekday(line.day, locale)} {shortDay(line.day, locale)}
                      </span>
                    </th>
                    <td>{line.sold}</td>
                    <td>{whole(Math.round(line.money / 100), locale)}</td>
                    <td>{whole(Math.round((line.money - line.cost - line.lostMoney) / 100), locale)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

const Group = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={`numbers-${id}`}>
    <h2 id={`numbers-${id}`}>{title}</h2>
    <ul>{children}</ul>
  </section>
);

/** A product and what there is to say about it. One that has left the shop has nothing left to open. */
function Line({
  product,
  name,
  note,
  locale,
  onOpen,
  children,
}: {
  product: Product | undefined;
  name: string;
  note: string;
  locale: Locale;
  onOpen: (code: string) => void;
  children: ReactNode;
}) {
  const content = (
    <>
      <Picture of={product ?? {}} locale={locale} />
      <span className="row-name">
        <span>{name}</span>
        <small>{note}</small>
      </span>
      {children}
    </>
  );
  return (
    <li>
      {product ? (
        <button type="button" className="line" onClick={() => onOpen(product.code)}>
          {content}
        </button>
      ) : (
        <div className="line">{content}</div>
      )}
    </li>
  );
}
