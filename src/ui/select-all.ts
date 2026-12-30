import type { FocusEvent } from 'react';

/**
 * What is typed takes the place of what was there. Safari puts its cursor where the finger was once
 * it is lifted, and forgets the selection: "40" typed over "44" would become "4404".
 */
export function selectAll({ target }: FocusEvent<HTMLInputElement>) {
  const all = () => target.setSelectionRange(0, target.value.length);
  all();
  const keep = (event: MouseEvent) => {
    event.preventDefault();
    all();
  };
  target.addEventListener('mouseup', keep, { once: true });
  // Reached with the keyboard: a later press is there to put the cursor somewhere.
  setTimeout(() => target.removeEventListener('mouseup', keep), 600);
}
