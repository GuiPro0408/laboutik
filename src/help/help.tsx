import { useState } from 'react';
import type { Locale } from '../lib/days';
import { codeOf, type SampleId } from '../lib/samples';
import type { Texts } from '../lib/texts';
import { Ask } from '../ui/ask';
import { Dialog } from '../ui/dialog';
import { Gauge } from '../ui/gauge';
import { Offer } from '../ui/offer';
import { Picture } from '../ui/picture';

export type Trial = 'buy' | 'sell' | 'report' | 'receive';

/** How to use the shop: what each colour means, what to do when, and a way to try it at once. */
export function Help({
  locale,
  texts,
  onTry,
  onReset,
  onClose,
}: {
  locale: Locale;
  texts: Texts;
  onTry: (what: Trial) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const words = texts.helping;
  const code = codeOf('riz');
  const [isResetting, setIsResetting] = useState(false);
  const topics: { id: keyof typeof words.topics; sample: SampleId; trial?: Trial }[] = [
    { id: 'buy', sample: 'huile', trial: 'buy' },
    { id: 'sell', sample: 'soda', trial: 'sell' },
    { id: 'report', sample: 'lait', trial: 'report' },
    { id: 'receive', sample: 'confiture', trial: 'receive' },
    { id: 'dates', sample: 'yaourt' },
  ];

  return (
    <Dialog className="help" labelledBy="help-title" title={words.title} close={texts.close} onClose={onClose}>
      <p className="help-lead">{words.lead}</p>
      <div className="topics">
        {topics.map(({ id, sample, trial }) => {
          const topic = words.topics[id];
          return (
            <section key={id}>
              <Picture of={{ sample }} locale={locale} />
              <div>
                <h3>{topic.title}</h3>
                <p>{topic.text}</p>
                {trial && 'try' in topic && (
                  <button type="button" className="button second" onClick={() => onTry(trial)}>
                    {topic.try}
                  </button>
                )}
              </div>
            </section>
          );
        })}
        <section className="bars">
          <div>
            <h3>{words.bars}</h3>
            <p>{words.barsText}</p>
            <ul className="levels">
              {(
                [
                  [words.full, 1],
                  [words.half, 0.5],
                  [words.low, 0.22],
                ] as const
              ).map(([label, level]) => (
                <li key={label}>
                  <Gauge code={code} from={1} level={level} isLow={level < 0.3} />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <h3 className="questions-title">{words.questions}</h3>
      <dl className="questions">
        {words.answers.map(([question, answer]) => (
          <div key={question}>
            <dt>{question}</dt>
            <dd>{answer}</dd>
          </div>
        ))}
      </dl>
      <h3 className="questions-title">{words.mine}</h3>
      <dl className="questions">
        {words.offers.map(([question, answer]) => (
          <div key={question}>
            <dt>{question}</dt>
            <dd>{answer}</dd>
          </div>
        ))}
      </dl>
      <Offer texts={texts} />
      {isResetting ? (
        <Ask question={words.askReset} yes={words.yesReset} no={words.noReset} isGrave onYes={onReset} onNo={() => setIsResetting(false)} />
      ) : (
        <button type="button" className="button second" onClick={() => setIsResetting(true)}>
          {words.reset}
        </button>
      )}
    </Dialog>
  );
}
