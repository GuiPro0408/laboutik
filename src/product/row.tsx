import { memo } from 'react';
import type { Locale } from '../lib/days';
import { nameOf } from '../lib/product-words';
import { count, level, type Product } from '../lib/stock';
import type { Texts } from '../lib/texts';
import { Gauge } from '../ui/gauge';
import { Picture } from '../ui/picture';

/** One product in the list. Only the line that changes is drawn again: a shop may have two hundred of them. */
export const Row = memo(function Row({
  product,
  news,
  isUrgent,
  isLow,
  locale,
  texts,
  isSelected,
  onOpen,
}: {
  product: Product;
  /** The one thing worth saying about it. Without it, how much is left. */
  news: string | null;
  isUrgent: boolean;
  isLow: boolean;
  locale: Locale;
  texts: Texts;
  isSelected: boolean;
  onOpen: (code: string) => void;
}) {
  const n = count(product);
  return (
    <button
      type="button"
      className="row"
      id={`row-${product.code}`}
      data-low={isLow || undefined}
      aria-pressed={isSelected}
      onClick={() => onOpen(product.code)}
    >
      <Picture of={product} locale={locale} />
      <span className="row-name">
        <span>{nameOf(product, texts)}</span>
        <small className={isUrgent ? 'urgent' : undefined}>{news ?? texts.product.remains(n, product.shelf)}</small>
      </span>
      <Gauge code={product.code} level={level(product)} isLow={isLow} />
      <span className="row-count">
        <span className="only-heard">, </span>
        {/* "6 left of 30" has just been said. */}
        <span aria-hidden={news === null || undefined}>{n}</span>
        {isLow && <span className="only-heard">, {texts.product.toBuy}</span>}
      </span>
    </button>
  );
});
