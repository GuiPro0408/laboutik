import type { Texts } from '../lib/texts';

/** Who has made this, and how to have one. */
export const PORTFOLIO = 'https://guillaumejuste.com/contact?need=crm';

export const Offer = ({ texts }: { texts: Texts }) => (
  <section className="offer" aria-labelledby="offer-title">
    <h2 id="offer-title">{texts.offer.title}</h2>
    <p>{texts.offer.text}</p>
    <a className="button light" href={PORTFOLIO}>
      {texts.offer.button}
    </a>
  </section>
);
