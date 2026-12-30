import { useEffect, useRef, type ReactNode } from 'react';
import { screenChanged } from '../lib/steady';
import { CloseIcon } from './icons';

/**
 * The dialog of the browser: it keeps the keyboard inside, closes on Escape or on the Back button
 * of Android, and gives the focus back to what opened it.
 */
export function Dialog({
  className = '',
  labelledBy,
  title,
  isBare = false,
  close,
  onClose,
  children,
}: {
  className?: string;
  labelledBy: string;
  /** Said in the bar at the top, beside the button to leave: nothing ever slides under it. */
  title?: string;
  /** Its content already has something of its own at the top, like the camera. */
  isBare?: boolean;
  close: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  /** Selecting some text and letting go outside is not asking to leave: the press must begin outside too. */
  const isPressedOutside = useRef(false);
  const openedAt = useRef(0);
  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    // The dialog itself, not its first button: a screen reader then says its title, and nothing is ringed.
    element.focus();
    openedAt.current = performance.now();
    screenChanged();
    return () => {
      element.close();
      screenChanged();
    };
  }, []);

  const leave = (
    <button type="button" className="close" aria-label={close} onClick={() => dialog.current?.close()}>
      <CloseIcon />
    </button>
  );
  return (
    <dialog
      ref={dialog}
      className={className}
      tabIndex={-1}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onPointerDown={(event) => {
        // A window that has just opened is not one that somebody wants to leave.
        isPressedOutside.current = event.target === dialog.current && performance.now() - openedAt.current > 900;
      }}
      onClick={(event) => {
        if (event.target === dialog.current && isPressedOutside.current) dialog.current.close();
      }}
    >
      {isBare ? (
        leave
      ) : (
        <div className="dialog-bar">
          {leave}
          {title && (
            <h2 id={labelledBy} tabIndex={-1}>
              {title}
            </h2>
          )}
        </div>
      )}
      <div className="dialog-inside">{children}</div>
    </dialog>
  );
}
