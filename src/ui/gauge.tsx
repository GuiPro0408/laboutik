import { memo, useEffect, useId, useState } from 'react';
import { bars } from '../lib/codes';

const pathOf = (runs: [number, number][]) => runs.map(([from, width]) => `M${from} 0h${width}v1h-${width}z`).join('');

/** The barcode of a product, which is also its stock: what is sold has faded. */
export const Gauge = memo(function Gauge({
  code,
  level,
  from = level,
  isLow = false,
}: {
  code: string;
  level: number;
  /** Where the bars start from when they appear, to be seen filling up. */
  from?: number;
  isLow?: boolean;
}) {
  const id = `left${useId().replace(/\W/g, '')}`;
  const [shown, setShown] = useState(from);
  const { width, runs } = bars(code);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(level));
    return () => cancelAnimationFrame(frame);
  }, [level]);

  return (
    <svg className="gauge" data-low={isLow || undefined} viewBox={`0 0 ${width} 1`} preserveAspectRatio="none" aria-hidden="true">
      <clipPath id={id}>
        <rect width={width * shown} height="1" />
      </clipPath>
      <path className="gone" d={pathOf(runs)} />
      <path className="left" d={pathOf(runs)} clipPath={`url(#${id})`} />
    </svg>
  );
});

/** The same bars, complete, as printed on a packet. */
export const Barcode = ({ code }: { code: string }) => {
  const { width, runs } = bars(code);
  return (
    <span className="barcode" aria-hidden="true">
      <svg viewBox={`0 0 ${width} 1`} preserveAspectRatio="none">
        <path d={pathOf(runs)} />
      </svg>
      {code}
    </span>
  );
};
