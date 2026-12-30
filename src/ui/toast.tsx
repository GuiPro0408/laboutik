export type Message = { text: string; change: number };

/** What just happened, with a way back while there is one. */
export function Toast({
  message,
  undoable,
  undo,
  onUndo,
}: {
  message: Message | null;
  undoable: number | null;
  undo: string;
  onUndo: (change: number) => void;
}) {
  return (
    <div className="toast" role="status" data-on={message ? '' : undefined}>
      {message && (
        <>
          <span>{message.text}</span>
          {message.change === undoable && (
            <button type="button" onClick={() => onUndo(message.change)}>
              {undo}
            </button>
          )}
        </>
      )}
    </div>
  );
}
