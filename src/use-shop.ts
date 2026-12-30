import { useCallback, useEffect, useRef, useState } from 'react';
import { todayInMauritius, type Day } from './lib/days';
import { sampleShop } from './lib/samples';
import type { Shop } from './lib/shop';
import { forget, keepShop, openStore, readShop, type Kept } from './lib/storage';

/** The page is written once, before anyone knows the date: only the numbers are right on that first image. */
export const ANY_DAY = '2027-01-01';

/**
 * The shop, kept in this browser as soon as something changes in it. Until then, it is made again
 * every day, with fresh dates.
 */
/** How many changes can be undone, one after the other. */
const STEPS = 30;

export function useShop() {
  const [today, setToday] = useState<Day | null>(null);
  const [shop, setShop] = useState(() => sampleShop(ANY_DAY));
  /** The number of the last change, while it can still be undone. */
  const [undoable, setUndoable] = useState<number | null>(null);
  const current = useRef(shop);
  /** What can be undone, the last change at the end. */
  const past = useRef<{ id: number; before: Shop; wasOwn: boolean }[]>([]);
  const changes = useRef(0);
  const isOwn = useRef(false);

  const show = useCallback((next: Shop) => {
    current.current = next;
    setShop(next);
  }, []);
  /** What the browser could keep, the last time something changed. */
  const [kept, setKept] = useState<Kept>('all');
  const keep = useCallback(() => {
    if (isOwn.current) setKept(keepShop(openStore(), current.current));
    else forget(openStore());
  }, []);

  const open = useCallback(() => {
    const day = todayInMauritius();
    const mine = readShop(openStore(), day);
    isOwn.current = mine !== null;
    past.current = [];
    setUndoable(null);
    setToday(day);
    show(mine ?? sampleShop(day));
  }, [show]);

  useEffect(open, [open]);

  useEffect(() => {
    // A page left open overnight wakes up on the right day.
    const wakeUp = () => {
      const day = todayInMauritius();
      if (!today || day === today) return;
      setToday(day);
      if (!isOwn.current) show(sampleShop(day));
    };
    // Another tab has changed the shop: this one follows, and has nothing left to undo.
    const follow = (event: StorageEvent) => {
      if (event.key === null || event.key === 'laboutik:shop') open();
    };
    const clock = setInterval(wakeUp, 30_000);
    document.addEventListener('visibilitychange', wakeUp);
    window.addEventListener('pageshow', wakeUp);
    window.addEventListener('storage', follow);
    return () => {
      clearInterval(clock);
      document.removeEventListener('visibilitychange', wakeUp);
      window.removeEventListener('pageshow', wakeUp);
      window.removeEventListener('storage', follow);
    };
  }, [open, show, today]);

  /** Changes the shop, and gives the number to undo it with. */
  const change = useCallback(
    (update: (shop: Shop) => Shop, isStillOwn = true): number => {
      const id = ++changes.current;
      past.current = [...past.current.slice(1 - STEPS), { id, before: current.current, wasOwn: isOwn.current }];
      isOwn.current = isStillOwn;
      show(update(current.current));
      keep();
      setUndoable(id);
      return id;
    },
    [keep, show],
  );
  /** One step back at a time: an older button does nothing until what came after it is undone. */
  const undo = useCallback(
    (id: number) => {
      const last = past.current.at(-1);
      if (last?.id !== id) return;
      isOwn.current = last.wasOwn;
      show(last.before);
      keep();
      past.current = past.current.slice(0, -1);
      setUndoable(past.current.at(-1)?.id ?? null);
    },
    [keep, show],
  );
  const reset = useCallback(() => change(() => sampleShop(todayInMauritius()), false), [change]);

  /** A photo that comes after the product was put on the shelf. It is not something to undo. */
  const addPhoto = useCallback(
    (code: string, photo: string) => {
      const add = (shop: Shop): Shop => ({
        ...shop,
        products: shop.products.map((product) => (product.code === code && !product.photo ? { ...product, photo } : product)),
      });
      past.current = past.current.map((step) => ({ ...step, before: add(step.before) }));
      show(add(current.current));
      keep();
    },
    [keep, show],
  );

  return { shop, today, kept, undoable, change, undo, reset, addPhoto };
}
