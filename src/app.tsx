import { useCallback, useEffect, useMemo, useState } from 'react';
import { Buy, NO_DRAFT, type BuyDraft } from './buy/buy';
import { Help, type Trial } from './help/help';
import { wakeSound } from './lib/beep';
import { timeInMauritius, type Locale } from './lib/days';
import { lookAll, PLACES } from './lib/look';
import { roundRupees } from './lib/money';
import { nameOf, newsOf, plain } from './lib/product-words';
import { codeOf } from './lib/samples';
import { bestSellers, lastDays, type Period } from './lib/report';
import * as shops from './lib/shop';
import * as stock from './lib/stock';
import { keepSteady } from './lib/steady';
import { isWelcomed, openStore, wasAtTill, welcome } from './lib/storage';
import { texts as allTexts } from './lib/texts';
import { Details, type ProductActions } from './product/details';
import { Row } from './product/row';
import { ReportLead } from './sales/lead';
import { ReportNumbers } from './sales/numbers';
import type { Arrival } from './scan/arrival';
import { Scanner, type ScanMode } from './scan/scanner';
import { Dialog } from './ui/dialog';
import { CloseIcon, FindIcon, Logo, ScanIcon } from './ui/icons';
import { Offer, PORTFOLIO } from './ui/offer';
import { Toast, type Message } from './ui/toast';
import { useBack } from './ui/use-back';
import { useWide } from './ui/use-wide';
import { ANY_DAY, useShop } from './use-shop';

const CODE = 'https://github.com/GuiPro0408/laboutik';
const HELP = '#help';
const VIEWS = { stock: '#stock', report: '#report' } as const;
type View = keyof typeof VIEWS;

type Opened = 'scan' | 'buy' | 'help' | 'product' | null;

export function App({ locale }: { locale: Locale }) {
  const texts = allTexts[locale];
  const { shop, today, kept, undoable, change, undo, reset, addPhoto } = useShop();
  const { products, sales, ticket } = shop;
  const day = today ?? ANY_DAY;
  const [selected, setSelected] = useState<string>(codeOf('nouille'));
  const [view, setView] = useState<View>('stock');
  const [period, setPeriod] = useState<Period>(30);
  const [opened, setOpened] = useState<Opened>(null);
  const [mode, setMode] = useState<ScanMode>('sell');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const [isNew, setIsNew] = useState(true);
  const isWide = useWide();
  /** What is begun and not finished stays, whatever window opens or closes. */
  const [given, setGiven] = useState('');
  const [draft, setDraft] = useState<BuyDraft>(NO_DRAFT);
  /** The shelves that were counted, by product, until someone says what became of what is missing. */
  const [asked, setAsked] = useState<Record<string, stock.Counted>>({});
  const looks = useMemo(() => lookAll({ products, sales }, day), [products, sales, day]);
  useEffect(keepSteady, []);

  const say = (text: string, about: number) => setMessage({ text, change: about });
  const hush = useCallback(() => setMessage(null), []);
  // Ten seconds after it happened, whether or not a dialog was hiding it. The toast keeps it longer while one reads it.
  useEffect(() => {
    if (!message) return;
    // Someone is reading it, or on the way to its button.
    const timer = setInterval(() => !document.querySelector('.toast:is(:hover, :focus-within)') && hush(), 10_000);
    return () => clearInterval(timer);
  }, [message, hush]);

  // The sales and the help have an address, so that Back goes back, and so that help can be sent to someone.
  useEffect(() => {
    setIsNew(!isWelcomed(openStore()));
    // The page was loaded again from the till, to get the reader of barcodes.
    const wasGiven = wasAtTill();
    if (wasGiven !== null) {
      setGiven(wasGiven);
      setOpened('scan');
    }
    const follow = () => {
      if (window.location.hash === HELP) {
        setOpened('help');
        setIsNew(false);
        welcome(openStore());
        return;
      }
      setOpened((current) => (current === 'help' ? null : current));
      setView(window.location.hash === VIEWS.report ? 'report' : 'stock');
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const [shownView, setShownView] = useState(view);
  if (shownView !== view) {
    setShownView(view);
    setMessage(null);
  }
  useEffect(() => {
    void window.scrollTo({ top: 0, behavior: 'instant' });
  }, [view]);

  const leaveHelp = useCallback(() => {
    if (opened !== 'help' || window.location.hash !== HELP) return;
    window.history.replaceState(null, '', view === 'report' ? VIEWS.report : window.location.pathname);
  }, [opened, view]);
  const close = useCallback(() => {
    leaveHelp();
    // Only what was closed: something else may have opened in the meantime.
    setOpened((current) => (current === opened ? null : current));
  }, [leaveHelp, opened]);
  useBack(opened !== null && opened !== 'help', close);
  const open = (what: Opened) => {
    hush();
    leaveHelp();
    setOpened(what);
  };

  const choose = useCallback(
    (code: string) => {
      hush();
      setSelected(code);
      if (!isWide || view === 'report') setOpened('product');
    },
    [hush, isWide, view],
  );

  // A phone turned on its side, a window made larger: the product is already beside the list.
  useEffect(() => {
    if (isWide && view === 'stock') setOpened((current) => (current === 'product' ? null : current));
  }, [isWide, view]);

  const chosen = products.find(({ code }) => code === selected);
  // Another tab has removed it: its window must not begin to speak of something else.
  useEffect(() => {
    if (!chosen) setOpened((current) => (current === 'product' ? null : current));
  }, [chosen]);
  const product = chosen ?? products[0];
  const name = (code: string) => {
    const found = products.find((one) => one.code === code);
    return found ? nameOf(found, texts) : '';
  };

  const clock = () => ({ today: day, at: timeInMauritius() });
  const actions: ProductActions = {
    onSellOne: (code) => {
      const id = change((now) => shops.sell(now, [{ code, n: 1, price: null }], clock()));
      say(texts.toast.sold(name(code)), id);
      return id;
    },
    onUnsell: (code, last) => {
      undo(last);
      say(texts.toast.unsold(name(code)), last);
    },
    onCount: (code, n) => {
      const { product, counted } = stock.countAgain(
        products.find((one) => one.code === code)!,
        n,
        asked[code],
      );
      setAsked({ ...asked, [code]: counted });
      say(
        texts.toast.counted(name(code), n),
        change((now) => shops.withProducts(now, (all) => stock.replace(all, product))),
      );
    },
    onMore: (code) => {
      const n = stock.count(products.find((one) => one.code === code)!) + 1;
      say(
        texts.toast.added(name(code)),
        change((now) => shops.correctCount(now, code, n)),
      );
    },
    onAnswer: (code, isSold) => {
      const lots = asked[code]!.missing;
      setAsked(({ [code]: _answered, ...others }) => others);
      if (!isSold) return;
      const n = lots.reduce((all, lot) => all + lot.n, 0);
      say(
        n === 1 ? texts.toast.sold(name(code)) : texts.toast.soldMany(name(code), n),
        change((now) => shops.sellMissing(now, code, lots, clock())),
      );
    },
    onLose: (code) =>
      say(
        texts.toast.lost(name(code)),
        change((now) => shops.loseOne(now, code, day)),
      ),
    onThrowPast: (code) =>
      say(
        texts.toast.thrown(name(code)),
        change((now) => shops.throwPast(now, code, day)),
      ),
    onEdit: (code, { price, cost, ...changes }, dates, isMistake) =>
      say(
        texts.toast.edited(changes.name ?? name(code)),
        change((now) =>
          shops.redate(
            shops.withProducts(
              isMistake && cost !== null
                ? shops.correctCost(shops.setPrices(now, code, { price }), code, cost)
                : shops.setPrices(now, code, { price, cost }),
              (all) => stock.edit(all, code, changes),
            ),
            code,
            dates,
          ),
        ),
      ),
    onRemove: (code) => {
      say(
        texts.toast.removed(name(code)),
        change((now) => shops.removeProduct(now, code)),
      );
      setOpened(null);
    },
  };

  /** Every product, the best sellers first, then the newest. The order is set when the counter opens: tiles do not move under the finger. */
  const [tiles, setTiles] = useState<string[]>([]);
  const orderTiles = () => {
    const best = bestSellers(sales, lastDays(day, 30), 8).map(({ code }) => code);
    const others = products.filter(({ code }) => !best.includes(code)).sort((a, b) => b.since.localeCompare(a.since));
    return [...best, ...others.map(({ code }) => code)];
  };
  const receive = ({ product: arrived, n, until, cost, photo }: Arrival) => {
    void photo?.then((kept) => kept && addPhoto(arrived.code, kept));
    setSelected(arrived.code);
    return change((now) =>
      shops.receive(
        shops.withProducts(now, (all) => stock.add(all, arrived)),
        { code: arrived.code, n, until, cost },
        day,
      ),
    );
  };
  const discover = ({ product: found, n, until, photo }: Arrival) => {
    void photo?.then((kept) => kept && addPhoto(found.code, kept));
    change((now) => shops.discover(now, found, n, until));
  };
  const scan = (what: ScanMode) => {
    wakeSound();
    setTiles(orderTiles());
    setMode(what);
    open('scan');
  };
  const tryIt = (what: Trial) => {
    if (what === 'report') window.location.hash = VIEWS.report;
    else if (what === 'buy') open('buy');
    else scan(what);
  };

  const waiting = ticket.reduce((total, { n }) => total + n, 0);
  const words = plain(search.trim());
  const found = words ? products.filter((one) => plain(nameOf(one, texts)).includes(words) || one.code.startsWith(words)) : products;
  const placed = (place: (typeof PLACES)[number]) => found.filter(({ code }) => looks[code]!.place === place);
  const all = Object.values(looks);
  const countOf = (place: (typeof PLACES)[number]) => all.filter((look) => look.place === place).length;
  const counts = {
    past: countOf('past'),
    late: countOf('late'),
    low: countOf('low'),
    soon: countOf('soon'),
    empty: all.filter(({ place, good }) => place === 'coming' && good < 1).length,
  };

  const shared = product && {
    product,
    look: looks[product.code]!,
    missing: (asked[product.code]?.missing ?? []).reduce((all, lot) => all + lot.n, 0),
    undoable,
    today,
    locale,
    texts,
    ...actions,
  };

  const notice = (
    <Toast
      message={message}
      undoable={undoable}
      undo={texts.toast.undo}
      onUndo={(about) => {
        undo(about);
        // The shelf is what it was before it was counted: there is nothing to ask any more.
        setAsked({});
        hush();
      }}
    />
  );

  return (
    <div className="shop" data-view={view} data-open={today ? '' : undefined}>
      <header className="lead">
        <div className="top">
          <p className="brand">
            <Logo />
            Laboutik <span>{texts.shop}</span>
          </p>
          <nav>
            <a href={HELP}>{texts.help}</a>
            <a href={texts.other.href} hrefLang={texts.other.lang} lang={texts.other.lang}>
              {texts.other.label}
            </a>
          </nav>
        </div>
        <nav className="views" aria-label={texts.sales.views.label}>
          {(['stock', 'report'] as const).map((one) => (
            <a key={one} href={VIEWS[one]} aria-current={one === view ? 'page' : undefined}>
              {texts.sales.views[one]}
            </a>
          ))}
        </nav>
        {view === 'report' ? (
          <ReportLead shop={shop} today={day} period={period} locale={locale} texts={texts} onPeriod={setPeriod} />
        ) : (
          <>
            <h1>{texts.state(counts)}</h1>
            <p className="hints">
              {isNew && <a href={HELP}>{texts.hint}</a>}
              <a href={PORTFOLIO}>{texts.offer.short}</a>
            </p>
            {product && (
              <div className="beside">
                <Details key={product.code} titleId="beside-title" {...shared!} />
              </div>
            )}
          </>
        )}
      </header>

      <main>
        {view === 'stock' && (
          <search className="find">
            <label>
              <FindIcon />
              <span className="only-heard">{texts.find}</span>
              <input type="search" placeholder={texts.find} value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            {search && (
              <button
                type="button"
                className="find-clear"
                aria-label={texts.clear}
                onClick={(event) => {
                  setSearch('');
                  event.currentTarget.parentElement?.querySelector('input')?.focus();
                }}
              >
                <CloseIcon />
              </button>
            )}
          </search>
        )}
        <div className="tools">
          <button
            type="button"
            className="button"
            aria-label={waiting ? `${texts.scan}${texts.ticket.waiting(waiting)}` : undefined}
            onClick={() => scan('sell')}
          >
            <ScanIcon />
            {texts.scan}
            {waiting > 0 && <span className="badge">{waiting}</span>}
          </button>
          <button type="button" className="button second" onClick={() => open('buy')}>
            {texts.order}
          </button>
        </div>

        <div className="list">
          {kept !== 'all' && (
            <p className="browser-full urgent" role="alert">
              {texts.full[kept]}
            </p>
          )}
          {view === 'report' ? (
            <ReportNumbers
              shop={shop}
              today={day}
              period={period}
              locale={locale}
              texts={texts}
              onOpen={choose}
              onRent={(month, isFromToday) => void change((now) => shops.setRent(now, month, isFromToday ? day : shops.ALWAYS))}
              onTakeBack={(id, money, isBack) =>
                say(
                  texts.sales.cancelled(roundRupees(money, locale), isBack),
                  change((now) => shops.takeBack(now, id)),
                )
              }
            />
          ) : (
            <>
              {PLACES.map((place) => {
                const group = placed(place);
                return (
                  group.length > 0 && (
                    <section key={place} aria-labelledby={`section-${place}`}>
                      <h2 id={`section-${place}`}>{texts.sections[place]}</h2>
                      <ul>
                        {group.map((one) => {
                          const news = newsOf(one, looks[one.code]!, day, locale, texts);
                          return (
                            <li key={one.code}>
                              <Row
                                product={one}
                                news={news?.text ?? null}
                                isUrgent={news?.isUrgent ?? false}
                                isLow={place === 'low'}
                                locale={locale}
                                texts={texts}
                                isSelected={isWide && one.code === product?.code}
                                onOpen={choose}
                              />
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )
                );
              })}
              {words && !found.length && (
                <div className="nothing">
                  <p role="status">{texts.notFound(search.trim())}</p>
                  <button type="button" className="button second" onClick={() => scan('receive')}>
                    {texts.delivery.scan}
                  </button>
                </div>
              )}
            </>
          )}
          <Offer texts={texts} />
          <footer>
            <p>{texts.foot.demo}</p>
            <p>
              <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">
                {texts.foot.source}
              </a>
            </p>
            <p>
              <a href={PORTFOLIO}>{texts.foot.madeBy}</a>
              <a href={CODE}>{texts.foot.code}</a>
            </p>
          </footer>
        </div>
      </main>

      {opened === 'product' && product && shared && (!isWide || view === 'report') && (
        <Dialog
          className="sheet"
          labelledBy="sheet-title"
          close={texts.close}
          onClose={() => {
            close();
            // Its line may have moved to another section, and the browser has lost it.
            requestAnimationFrame(
              () => document.activeElement === document.body && document.getElementById(`row-${product.code}`)?.focus(),
            );
          }}
        >
          <Details key={product.code} titleId="sheet-title" {...shared} />
          {notice}
        </Dialog>
      )}
      {opened === 'scan' && today && (
        <Scanner
          products={products}
          ticket={ticket}
          tiles={tiles}
          today={today}
          locale={locale}
          texts={texts}
          mode={mode}
          undoable={undoable}
          given={given}
          isKept={kept !== 'nothing'}
          onRing={(code, isInPlace) => void change((now) => shops.ring(now, code, isInPlace))}
          onUnring={(code) => void change((now) => shops.unring(now, code))}
          onClear={() => change(shops.clearTicket)}
          onGiven={setGiven}
          onPrice={(code, price) => void change((now) => shops.priceAtCounter(now, code, price))}
          onKeepPrice={(code) => void change((now) => shops.keepPrice(now, code))}
          onFinish={() => change((now) => shops.finish(now, clock()))}
          onReceive={receive}
          onDiscover={discover}
          onUndo={undo}
          onClose={close}
        />
      )}
      {opened === 'buy' && today && (
        <Buy
          looks={looks}
          draft={draft}
          onDraft={setDraft}
          onDeliver={(lines) => change((now) => shops.deliver(now, lines, day))}
          onRest={(missing, due) => void change((now) => shops.expectRest(now, missing, due))}
          onCancelOrder={(supplier) => void change((now) => shops.withProducts(now, (before) => stock.cancelOrder(before, supplier)))}
          onScan={() => scan('receive')}
          shop={shop}
          today={today}
          locale={locale}
          texts={texts}
          undoable={undoable}
          onOrder={(quantities, due) => change((now) => shops.withProducts(now, (before) => stock.markOrdered(before, quantities, due)))}
          onUndo={undo}
          onClose={close}
        />
      )}
      {opened === 'help' && (
        <Help
          locale={locale}
          texts={texts}
          onTry={tryIt}
          onReset={() => {
            say(texts.helping.resetDone, reset());
            setDraft(NO_DRAFT);
            setGiven('');
            setAsked({});
            close();
          }}
          onClose={close}
        />
      )}

      {!opened && notice}
    </div>
  );
}
