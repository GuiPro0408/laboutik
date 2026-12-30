/** Further than this, it is another button that is meant. */
const NEAR = 32;
const QUICK = 550;

let last = { x: 0, y: 0, at: -QUICK };
let changedAt = 0;

/** A window has opened or closed: what is under the finger is not what it was. */
export const screenChanged = () => {
  changedAt = performance.now();
};

/**
 * A thumb that presses twice means one thing. When the first press has changed the screen, the
 * second one would land on something nobody chose: an order would leave, a sale would come back.
 */
export function isSecondTap(x: number, y: number, at: number): boolean {
  const isIt = changedAt > last.at && at - last.at < QUICK && Math.hypot(x - last.x, y - last.y) < NEAR;
  last = { x, y, at };
  return isIt;
}

export function keepSteady(): () => void {
  const guard = (event: MouseEvent) => {
    // The keyboard and the screen readers press without a place: they know what they press.
    if (event.detail === 0 || !isSecondTap(event.clientX, event.clientY, event.timeStamp)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  window.addEventListener('click', guard, true);
  return () => window.removeEventListener('click', guard, true);
}
