import { useEffect, useRef, useState, type RefObject } from 'react';
import { beep } from '../lib/beep';
import { isCode, ownCode, tidyCode } from '../lib/codes';
import type { Day, Locale } from '../lib/days';
import { rupees, type Cents } from '../lib/money';
import { takePhoto } from '../lib/photo';
import { nameOf, plain } from '../lib/product-words';
import { codeOf, DELIVERY, sampleOf, type SampleId } from '../lib/samples';
import type { TicketLine } from '../lib/shop';
import { screenChanged } from '../lib/steady';
import { comeBack } from '../lib/storage';
import { count, isLow, level, type Product } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Dialog } from '../ui/dialog';
import { Barcode, Gauge } from '../ui/gauge';
import { Picture } from '../ui/picture';
import { ArrivalForm, type Arrival } from './arrival';
import { Ticket } from './ticket';
import { useCamera } from './use-camera';

export type ScanMode = 'sell' | 'receive';
type Result =
  | { kind: 'received'; code: string; n: number; before: number; change: number }
  | { kind: 'undone' }
  | { kind: 'cleared'; change: number; given: string }
  | { kind: 'done'; total: Cents; back: Cents | null; given: string; change: number; sold: { product: Product; to: number }[] };

/** How long a product of the demo stays in front of the camera. */
const STAY = 1800;
/** The camera states that one can try to get out of. */
const RETRIES = ['refused', 'busy', 'ended', 'unreadable'];

/** What has just been drawn can only be reached once it is there. */
const goTo = (place: RefObject<HTMLElement | null>) =>
  requestAnimationFrame(() => {
    place.current?.focus({ preventScroll: true });
    place.current?.scrollIntoView({ block: 'nearest' });
  });

export function Scanner({
  products,
  ticket,
  tiles,
  given,
  isKept,
  today,
  locale,
  texts,
  mode,
  undoable,
  onRing,
  onUnring,
  onClear,
  onGiven,
  onPrice,
  onKeepPrice,
  onFinish,
  onReceive,
  onDiscover,
  onUndo,
  onClose,
}: {
  products: Product[];
  /** What the customer at the counter has in hand. Closing loses nothing. */
  ticket: TicketLine[];
  /** Every product, the best sellers first: within reach when there is no camera. */
  tiles: string[];
  given: string;
  /** False when this browser remembers nothing. */
  isKept: boolean;
  today: Day;
  locale: Locale;
  texts: Texts;
  mode: ScanMode;
  undoable: number | null;
  onRing: (code: string, isInPlace: boolean) => void;
  onUnring: (code: string) => void;
  onClear: () => number;
  onGiven: (given: string) => void;
  onPrice: (code: string, price: Cents) => void;
  onKeepPrice: (code: string) => void;
  onFinish: () => number;
  onReceive: (arrival: Arrival) => number;
  /** A product nobody knew, found in the hands of a customer. */
  onDiscover: (arrival: Arrival) => void;
  onUndo: (change: number) => void;
  onClose: () => void;
}) {
  const words = texts.scanner;
  const [result, setResult] = useState<Result | null>(null);
  /** What the customer holds and the shop has never seen. It stays here until someone says what to do with it. */
  const [strangers, setStrangers] = useState<string[]>([]);
  const [isBlocked, setIsBlocked] = useState(false);
  const [latest, setLatest] = useState<{ code: string; before: number; id: number } | null>(null);
  /** What the camera has just read, said on its picture. */
  const [caught, setCaught] = useState<{ name: string; n: number; id: number } | null>(null);
  /** The items being counted. The camera waits meanwhile. */
  const [arriving, setArriving] = useState<{ code: string; name: string } | null>(null);
  /** Added in the middle of a sale: the customer still wants it. */
  const [awaited, setAwaited] = useState<string | null>(null);
  const [shownSample, setShownSample] = useState<{ sample: SampleId; id: number } | null>(null);
  /** Waiting for the photo of a new product: who asked for it will receive it here. */
  const [posing, setPosing] = useState<{ done: (photo: string | null) => void } | null>(null);
  const [typed, setTyped] = useState('');
  /** While one films, the products stay out of the way of the ticket, until one looks for them. */
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [fault, setFault] = useState<'wrongCode' | 'shortCode' | 'nobody' | 'several' | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const unknown = useRef<HTMLDivElement>(null);
  const shutter = useRef<HTMLButtonElement>(null);
  const turn = useRef(0);
  const leave = useRef(0);
  const find = (code: string) => products.find((product) => product.code === code) ?? null;
  const numberOf = (code: string) => ticket.find((line) => line.code === code)?.n ?? 0;

  const ring = (code: string, isInPlace = false) => {
    const product = find(code);
    if (!product) return;
    setLatest({ code, before: Math.max(0, (count(product) - numberOf(code)) / product.shelf), id: ++turn.current });
    onRing(code, isInPlace);
  };
  const read = (code: string) => {
    if (mode === 'receive') {
      setResult(null);
      setArriving({ code, name: '' });
    } else if (find(code)) {
      setResult(null);
      ring(code);
    } else {
      setStrangers((others) => (others.includes(code) ? others : [...others, code]));
      goTo(unknown);
    }
  };

  const camera = useCamera(
    mode,
    (code) => {
      navigator.vibrate?.(40);
      beep();
      setShownSample(null);
      setIsBrowsing(false);
      const product = find(code);
      setCaught({ name: product ? nameOf(product, texts) : code, n: numberOf(code) + 1, id: ++turn.current });
      read(code);
    },
    arriving !== null,
  );
  const isFilming = camera.state === 'on';
  useEffect(() => {
    if (!caught) return;
    const timer = setTimeout(() => setCaught(null), 1600);
    return () => clearTimeout(timer);
  }, [caught]);

  const pose = () =>
    new Promise<string | null>((resolve) => {
      setShownSample(null);
      setPosing({
        done: (photo) => {
          setPosing(null);
          resolve(photo);
        },
      });
    });
  useEffect(() => {
    if (!posing) return;
    view.current?.scrollIntoView({ block: 'nearest' });
    shutter.current?.focus({ preventScroll: true });
  }, [posing]);

  const ringer = useRef(ring);
  useEffect(() => {
    ringer.current = ring;
  });
  useEffect(() => {
    if (!awaited || !products.some(({ code }) => code === awaited)) return;
    setAwaited(null);
    ringer.current(awaited);
  }, [awaited, products]);

  // It is on the ticket at once, and the laser is only there to be seen: three quick taps are three items.
  const showSample = (sample: SampleId) => {
    clearTimeout(leave.current);
    setShownSample({ sample, id: ++turn.current });
    // The product steps aside, and the camera shows what is in front of it again.
    leave.current = window.setTimeout(() => setShownSample(null), STAY);
    read(codeOf(sample));
  };
  useEffect(() => () => clearTimeout(leave.current), []);
  const tap = (code: string) => {
    // It has been found: the next customer starts from the whole shop.
    setTyped('');
    setFault(null);
    const sample = sampleOf(code);
    if (sample) showSample(sample);
    else read(code);
  };

  // Someone using a keyboard or a screen reader goes on from what has just appeared.
  useEffect(() => {
    if (arriving) form.current?.focus({ preventScroll: true });
  }, [arriving]);

  const lines = ticket.flatMap(({ code, n, price }) => {
    const product = find(code);
    return product ? [{ product, n, price }] : [];
  });
  const shown = result?.kind === 'received' ? find(result.code) : null;
  const isSelling = mode === 'sell' && !arriving;

  /** Letters look for a name, digits for a code. */
  const search = /\p{L}/u.test(typed) ? plain(typed.trim()) : '';
  /** What has just been added comes last: the others do not move. */
  const shelf = [...tiles, ...products.map(({ code }) => code).filter((code) => !tiles.includes(code))];
  const found = search ? shelf.filter((code) => plain(nameOf(find(code) ?? {}, texts)).includes(search)) : shelf;
  const addByHand = () => {
    if (search) {
      if (!found.length) return setFault('nobody');
      // "sa" is as much the soap as the sardines: nobody chooses for the shopkeeper.
      const exact = found.filter((code) => plain(nameOf(find(code) ?? {}, texts)) === search);
      if (found.length > 1 && exact.length !== 1) return setFault('several');
      return tap(exact[0] ?? found[0]!);
    }
    const code = tidyCode(typed);
    if (!isCode(code)) return setFault(/^(\d{8}|\d{13})$/.test(code) ? 'wrongCode' : 'shortCode');
    setTyped('');
    setShownSample(null);
    read(code);
  };
  /** Bread, or loose sweets: the shop gives it a number of its own. */
  const addWithoutBars = (name: string) => {
    setResult(null);
    setTyped('');
    setFault(null);
    setArriving({ code: ownCode([...products.map(({ code }) => code), ...strangers]), name });
  };

  const byHand = (
    <form
      className="by-hand"
      onSubmit={(event) => {
        event.preventDefault();
        addByHand();
      }}
    >
      <label htmlFor="typed-code" className={mode === 'sell' ? 'only-heard' : undefined}>
        {mode === 'sell' ? words.find : words.typeCode}
      </label>
      <input
        id="typed-code"
        inputMode={mode === 'sell' ? 'search' : 'numeric'}
        autoComplete="off"
        placeholder={mode === 'sell' ? words.find : undefined}
        onFocus={() => setIsBrowsing(true)}
        value={typed}
        maxLength={40}
        aria-invalid={fault !== null}
        aria-describedby={fault ? 'code-wrong' : undefined}
        onChange={(event) => {
          setTyped(event.target.value);
          setFault(null);
        }}
      />
      <button type="submit" className="button second">
        {words[mode]}
      </button>
      {(fault || (search && !found.length)) && (
        <p id="code-wrong" className="urgent" role="alert">
          {fault && fault !== 'nobody' ? words[fault] : texts.notFound(typed.trim())}
        </p>
      )}
      {mode === 'sell' && search && !found.length && (
        <button type="button" className="button second by-name" onClick={() => addWithoutBars(typed.trim())}>
          {words.sellIt(typed.trim())}
        </button>
      )}
    </form>
  );

  return (
    <Dialog className="scanner" labelledBy="scan-title" isBare close={texts.close} onClose={onClose}>
      <div
        className="view"
        ref={view}
        data-camera={camera.state}
        data-filming={isFilming || undefined}
        data-posing={posing ? '' : undefined}
      >
        <video ref={camera.video} playsInline muted aria-hidden="true" />
        {shownSample ? (
          <div className="caught" key={`caught${shownSample.id}`}>
            <Picture of={shownSample} locale={locale} isLarge />
            <Barcode code={codeOf(shownSample.sample)} />
          </div>
        ) : (
          !isFilming && (
            <div className="view-words">
              {camera.state === 'off' ? (
                <button type="button" className="button light" onClick={() => void camera.start()}>
                  {words.turnOn}
                </button>
              ) : (
                <>
                  <p role="status">{words[camera.state as Exclude<typeof camera.state, 'off' | 'on'>]}</p>
                  {RETRIES.includes(camera.state) && (
                    <button
                      type="button"
                      className="button light"
                      // A part of the page that did not come is only asked for again by a new page. The ticket is kept.
                      onClick={() => {
                        if (camera.state !== 'unreadable') return void camera.start();
                        comeBack(given);
                        window.location.reload();
                      }}
                    >
                      {words.retry}
                    </button>
                  )}
                </>
              )}
            </div>
          )
        )}
        {posing && (
          <>
            <i className="pose" />
            <p className="view-hint">{texts.photo.front}</p>
            <button
              ref={shutter}
              type="button"
              className="shutter"
              aria-label={texts.photo.take}
              onClick={() => {
                navigator.vibrate?.(25);
                posing.done(camera.video.current ? takePhoto(camera.video.current) : null);
              }}
            />
          </>
        )}
        {((isFilming && !posing && camera.hint !== 'preparing') || shownSample) && (
          <i className="laser" key={`laser${shownSample?.id ?? ''}`} />
        )}
        {caught && (
          <p className="read" key={caught.id} role="status">
            <b aria-hidden="true">✓</b> {caught.name}
            {caught.n > 1 && mode === 'sell' && `\u00a0× ${caught.n}`}
          </p>
        )}
        {isFilming && !shownSample && !arriving && !caught && (
          <p className="view-hint" role="status">
            {words[camera.hint]}
          </p>
        )}
      </div>

      <div className="scan-side" data-filming={(isFilming && !isBrowsing && !search) || undefined}>
        <div className="scan-top">
          <h2 id="scan-title" ref={title} tabIndex={-1}>
            {arriving ? (mode === 'sell' ? words.isNew : words.newTitle) : mode === 'sell' ? words.sellTitle : words.receiveTitle}
          </h2>
          {isSelling && lines.length > 0 && (
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setResult({ kind: 'cleared', change: onClear(), given });
                onGiven('');
                setLatest(null);
                setStrangers([]);
                goTo(title);
              }}
            >
              {texts.ticket.clear}
            </button>
          )}
        </div>
        {!isKept && <p className="urgent">{texts.ticket.notKept}</p>}

        {isSelling && (
          <>
            {byHand}
            <div className="tiles" role="group" aria-label={texts.ticket.tap}>
              {found.map((code) => {
                const product = find(code);
                return (
                  product && (
                    <button key={code} type="button" onClick={() => tap(code)}>
                      <Picture of={product} locale={locale} />
                      <span>{nameOf(product, texts)}</span>
                      {product.price !== null && <small>{rupees(product.price, locale)}</small>}
                    </button>
                  )
                );
              })}
            </div>
          </>
        )}

        {isSelling && strangers.length > 0 && (
          <div className="strangers" ref={unknown} tabIndex={-1} role="status">
            {strangers.map((code) => (
              <div key={code} className="result" data-blocked={isBlocked || undefined}>
                <Picture of={{}} locale={locale} />
                <div>
                  <b>{code}</b>
                  <p>{words.stranger}</p>
                </div>
                <div className="result-answers">
                  <button type="button" className="button" onClick={() => setArriving({ code, name: '' })}>
                    {words.receiveIt}
                  </button>
                  <button type="button" className="button second" onClick={() => setStrangers(strangers.filter((one) => one !== code))}>
                    {words.leaveIt}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="result" role="status" ref={outcome} tabIndex={-1} data-empty={result ? undefined : ''}>
          {result?.kind === 'undone' && <p>{words.undone}</p>}
          {result?.kind === 'cleared' && result.change === undoable && (
            <div className="sent">
              {texts.ticket.cleared}
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  onUndo(result.change);
                  onGiven(result.given);
                  setResult(null);
                  goTo(title);
                }}
              >
                {words.undo}
              </button>
            </div>
          )}
          {result?.kind === 'done' && (
            <div className="sale-done">
              <p className="sale-saved">{texts.ticket.done(rupees(result.total, locale))}</p>
              {result.back !== null && result.back > 0 && (
                <p className="give-back">
                  {texts.ticket.change} <b>{rupees(result.back, locale)}</b>
                </p>
              )}
              {result.change === undoable && (
                <button
                  type="button"
                  className="quiet"
                  onClick={() => {
                    onUndo(result.change);
                    onGiven(result.given);
                    setResult(null);
                    goTo(title);
                  }}
                >
                  {texts.ticket.reopen}
                </button>
              )}
              <ul className="sale-bars">
                {result.sold.map(({ product, to }) => (
                  <li key={product.code}>
                    {nameOf(product, texts)}
                    <Gauge code={product.code} from={level(product)} level={to} isLow={to < 1 / 3} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result?.kind === 'received' && shown && (
            <>
              <Picture of={shown} locale={locale} />
              <div>
                <b>{nameOf(shown, texts)}</b>
                <p>{words.received(result.n)}</p>
              </div>
              {result.change === undoable && (
                <button
                  type="button"
                  className="quiet"
                  onClick={() => {
                    onUndo(result.change);
                    setResult({ kind: 'undone' });
                    goTo(outcome);
                  }}
                >
                  {words.undo}
                </button>
              )}
              <Gauge key={result.change} code={shown.code} from={result.before} level={level(shown)} isLow={isLow(shown, today)} />
            </>
          )}
        </div>

        {isSelling && lines.length > 0 && (
          <Ticket
            lines={lines}
            today={today}
            locale={locale}
            texts={texts}
            latest={latest}
            given={given}
            onGiven={onGiven}
            onMore={(code) => ring(code, true)}
            onLess={(code) => {
              onUnring(code);
              setLatest(null);
              if (lines.length === 1 && lines[0]!.n === 1) goTo(title);
            }}
            onPrice={onPrice}
            onKeepPrice={onKeepPrice}
            onFinish={(total, back) => {
              // The customer still holds something that nobody has priced.
              if (strangers.length) {
                setIsBlocked(true);
                return goTo(unknown);
              }
              const sold = lines
                .slice(0, 3)
                .map(({ product, n }) => ({ product, to: Math.min(1, Math.max(0, (count(product) - n) / product.shelf)) }));
              const change = onFinish();
              setResult({ kind: 'done', total, back, given, change, sold });
              setLatest(null);
              onGiven('');
              setShownSample(null);
              screenChanged();
              goTo(outcome);
            }}
          />
        )}
        {isSelling && !lines.length && !result && !strangers.length && (
          <p className="scan-empty">{isFilming ? texts.ticket.emptyFilming : texts.ticket.empty}</p>
        )}

        {arriving ? (
          <div className="arrival" ref={form} tabIndex={-1}>
            <ArrivalForm
              key={arriving.code}
              code={arriving.code}
              firstName={arriving.name}
              product={find(arriving.code)}
              isSale={mode === 'sell'}
              today={today}
              locale={locale}
              texts={texts}
              pose={isFilming ? pose : null}
              onCancel={() => {
                posing?.done(null);
                setArriving(null);
                setShownSample(null);
                goTo(title);
              }}
              onArrive={(arrival) => {
                const { code } = arrival.product;
                const known = find(code);
                setArriving(null);
                setShownSample(null);
                if (mode === 'sell') {
                  onDiscover(arrival);
                  setStrangers(strangers.filter((one) => one !== code));
                  setAwaited(code);
                  goTo(title);
                  return;
                }
                const change = onReceive(arrival);
                setResult({ kind: 'received', code, n: arrival.n, before: known ? level(known) : 0, change });
                goTo(outcome);
              }}
            />
          </div>
        ) : (
          mode === 'receive' && (
            <>
              <div className="samples" role="group" aria-labelledby="samples-title">
                <p id="samples-title">{words.samples}</p>
                {DELIVERY.map((sample) => {
                  const product = find(codeOf(sample));
                  return (
                    <button key={sample} type="button" onClick={() => showSample(sample)}>
                      <Picture of={product ?? { sample }} locale={locale} />
                      {product ? nameOf(product, texts) : texts.names[sample]}
                    </button>
                  );
                })}
              </div>
              {byHand}
              <div className="no-bars">
                <button type="button" className="button second" onClick={() => addWithoutBars('')}>
                  {words.noBars}
                </button>
                <p>{words.noBarsWhy}</p>
              </div>
            </>
          )
        )}
      </div>
    </Dialog>
  );
}
