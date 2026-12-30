import { useRef, useState } from 'react';
import { Choice } from '../ui/choice';
import type { Locale } from '../lib/days';
import { readPrice, rupees, writePrice, type Cents } from '../lib/money';
import type { Account } from '../lib/report';
import type { Texts } from '../lib/texts';
import { selectAll } from '../ui/select-all';

/** From what came in to what is left, line by line, as one would write it on paper. */
export function AccountTable({
  account,
  month,
  isToday,
  locale,
  texts,
  onRent,
}: {
  account: Account;
  /** What one month costs, whatever is sold. */
  month: Cents | null;
  /** The day is not over: its rent may still be earned. */
  isToday: boolean;
  locale: Locale;
  texts: Texts;
  onRent: (month: Cents | null, isFromToday: boolean) => void;
}) {
  const words = texts.account;
  const [draft, setDraft] = useState<string | null>(null);
  const [isWrong, setIsWrong] = useState(false);
  const [since, setSince] = useState<'today' | 'always'>('today');
  const [isSaved, setIsSaved] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const typed = draft === null ? null : readPrice(draft);
  const isChanging = month !== null && typed !== 'wrong' && typed !== month;
  const minus = (cents: Cents) => (cents ? `−\u00a0${rupees(cents, locale)}` : rupees(0, locale));

  return (
    <div className="account">
      <dl>
        <div>
          <dt>
            {words.sales} <small>{texts.sales.items(account.sold)}</small>
          </dt>
          <dd>{rupees(account.money, locale)}</dd>
        </div>
        <div>
          <dt>{words.cost}</dt>
          <dd>{minus(account.cost)}</dd>
        </div>
        <div>
          <dt>
            {words.lost} {account.lost > 0 && <small>{texts.sales.lostNote(account.lost)}</small>}
          </dt>
          <dd>{minus(account.lostMoney)}</dd>
        </div>
        <div>
          <dt>
            {words.fixed}{' '}
            <button
              ref={edit}
              type="button"
              className="quiet"
              aria-expanded={draft !== null}
              onClick={() => {
                setIsSaved(false);
                setDraft(draft === null ? writePrice(month, locale) : null);
              }}
            >
              {month === null ? words.add : texts.product.edit}
            </button>
            <span className="only-heard" role="status">
              {isSaved && words.saved}
            </span>
          </dt>
          <dd>{minus(account.fixed)}</dd>
        </div>
        <div className="account-result">
          <dt>{account.result >= 0 ? words.gain : isToday ? words.toEarn : words.loss}</dt>
          <dd className={account.result < 0 && !isToday ? 'urgent' : undefined}>{rupees(Math.abs(account.result), locale)}</dd>
        </div>
      </dl>
      {draft !== null && (
        <form
          className="fixed-costs"
          onSubmit={(event) => {
            event.preventDefault();
            const read = readPrice(draft);
            if (read === 'wrong') return setIsWrong(true);
            onRent(read, isChanging && since === 'today');
            setDraft(null);
            setIsSaved(true);
            edit.current?.focus();
          }}
        >
          <label className="field">
            <span>{words.monthly}</span>
            <span className="price">
              <span aria-hidden="true">Rs</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                autoFocus
                onFocus={selectAll}
                value={draft}
                aria-invalid={isWrong}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setIsWrong(false);
                }}
              />
            </span>
          </label>
          <button type="submit" className="button">
            {texts.product.save}
          </button>
          {isChanging && (
            <Choice
              name="rent-since"
              legend={words.since}
              options={[
                ['today', words.fromToday],
                ['always', words.always],
              ]}
              value={since}
              onChange={setSince}
            />
          )}
          <p className={isWrong ? 'urgent' : undefined} role={isWrong ? 'alert' : undefined}>
            {isWrong ? texts.prices.wrong : words.why}
          </p>
        </form>
      )}
    </div>
  );
}
