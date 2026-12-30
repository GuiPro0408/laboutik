/**
 * How long a packet must be out of sight before the same one counts again, in milliseconds: as the
 * readers of the tills do. Shorter, a finger over the bars makes a second packet. Longer, the second
 * of two bottles is not counted.
 */
const AWAY = 1000;
/** The till was closed for longer than that: whatever is in front of it now is new. */
const FORGOTTEN = 5000;

/**
 * The camera sees the same packets ten times a second, and sometimes misreads one. This says when a
 * code really counts: seen twice in a row, and not again until its packet has left.
 *
 * Only images without the packet say that it has left. Time alone says nothing: an old phone may
 * need a second to read one image.
 */
export function createGate() {
  /** What has counted and is still there, with the time of the first image without it. */
  const counted = new Map<string, number | null>();
  let candidate: string | null = null;
  let lastLook = -Infinity;

  /** Every packet in view that has already counted stays counted, wherever it is in the picture. */
  const wait = (codes: string[], now: number) => {
    if (now - lastLook > FORGOTTEN) counted.clear();
    lastLook = now;
    for (const [code, goneSince] of counted) {
      if (codes.includes(code)) counted.set(code, null);
      else if (goneSince === null) counted.set(code, now);
      else if (now - goneSince >= AWAY) counted.delete(code);
    }
  };

  return {
    /** While the shopkeeper counts, nothing new is read. */
    wait,
    /** The codes in view, the one in the middle first: that is the one being shown. */
    see(codes: string[], now: number): string | null {
      wait(codes, now);
      const shown = codes[0] ?? null;
      if (shown === null || counted.has(shown)) {
        candidate = null;
        return null;
      }
      if (candidate !== shown) {
        candidate = shown;
        return null;
      }
      candidate = null;
      counted.set(shown, null);
      return shown;
    },
  };
}
