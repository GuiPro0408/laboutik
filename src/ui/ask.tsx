import { useEffect, useRef } from 'react';

/** A question before what cannot be guessed, in the place of the button that was pressed. */
export function Ask({
  question,
  yes,
  no,
  isGrave = false,
  onYes,
  onNo,
}: {
  question: string;
  yes: string;
  no: string;
  /** Something will be lost. */
  isGrave?: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    place.current?.focus({ preventScroll: true });
    place.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div className="ask" role="group" aria-label={question} tabIndex={-1} ref={place}>
      <p>{question}</p>
      <button type="button" className={isGrave ? 'button second urgent' : 'button second'} onClick={onYes}>
        {yes}
      </button>
      <button type="button" className="button second" onClick={onNo}>
        {no}
      </button>
    </div>
  );
}
