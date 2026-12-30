import { useEffect, useRef } from 'react';

type State = { layer?: 'open' | 'shut' } | null;
const layer = () => (window.history.state as State)?.layer;

/**
 * Back closes the window that is open, instead of leaving the shop with a form half typed. One page
 * of history is enough for all of them: once closed, it is used again for the next one.
 */
export function useBack(isOpen: boolean, onBack: () => void) {
  const now = useRef({ isOpen, onBack });
  useEffect(() => {
    now.current = { isOpen, onBack };
  });
  useEffect(() => {
    const here = window.location.href;
    if (isOpen) {
      if (layer() === undefined) window.history.pushState({ layer: 'open' }, '', here);
      else window.history.replaceState({ layer: 'open' }, '', here);
    } else if (layer() === 'open') window.history.replaceState({ layer: 'shut' }, '', here);
  }, [isOpen]);
  useEffect(() => {
    const follow = () => {
      if (now.current.isOpen && layer() !== 'open') now.current.onBack();
      // Forward again: there is nothing to open any more.
      else if (!now.current.isOpen && layer() === 'open') window.history.replaceState({ layer: 'shut' }, '', window.location.href);
    };
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, []);
}
