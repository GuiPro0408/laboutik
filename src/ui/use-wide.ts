import { useSyncExternalStore } from 'react';

/** The same width as in the styles: from there, a product stands beside the list instead of over it. */
const WIDE = '(min-width: 62.5rem)';

const subscribe = (onChange: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
export const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => matchMedia(WIDE).matches,
    () => false,
  );
