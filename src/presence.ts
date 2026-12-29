import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/** Something in a list, that may already be on its way out. */
export type Shown<T> = {
  key: number;
  item: T;
  leaving: boolean;
  /** Came later than the list itself. */
  arrived: boolean;
};

type KeyOf<T> = (item: T) => number;

export const begin = <T>(items: T[], keyOf: KeyOf<T>): Shown<T>[] =>
  items.map(item => ({
    key: keyOf(item),
    item,
    leaving: false,
    arrived: false,
  }));

/** The new items, and between them at their old places the ones that are leaving. */
export function merge<T>(
  before: Shown<T>[],
  items: T[],
  keyOf: KeyOf<T>,
): Shown<T>[] {
  const known = new Map(before.map(shown => [shown.key, shown]));
  const next: Shown<T>[] = items.map(item => {
    const key = keyOf(item);
    return {
      key,
      item,
      leaving: false,
      arrived: known.get(key)?.arrived ?? true,
    };
  });
  before.forEach((shown, i) => {
    if (next.some(n => n.key === shown.key)) return;
    const previous = before[i - 1]?.key;
    next.splice(next.findIndex(n => n.key === previous) + 1, 0, {
      ...shown,
      leaving: true,
    });
  });
  return next;
}

export const gone = <T>(shown: Shown<T>[], key: number): Shown<T>[] =>
  shown.filter(s => s.key !== key || !s.leaving);

/** Keeps what was taken out of `items` until its movement is over. `keyOf` must not change. */
export function usePresence<T>(items: T[], keyOf: KeyOf<T>) {
  const [shown, setShown] = useState(() => begin(items, keyOf));
  const [seen, setSeen] = useState(items);
  if (seen !== items) {
    setSeen(items);
    setShown(merge(shown, items, keyOf));
  }
  const onGone = useCallback(
    (key: number) => setShown(now => gone(now, key)),
    [],
  );
  return [shown, onGone] as const;
}

/** For each of them: calls `onGone` when nothing in it moves any more. Without movement that is at once. */
export function useLeaving<E extends HTMLElement>(
  key: number,
  leaving: boolean,
  onGone: (key: number) => void,
) {
  const ref = useRef<E>(null);
  useLayoutEffect(() => {
    if (!leaving || !ref.current) return;
    let current = true;
    const moving = ref.current
      .getAnimations({ subtree: true })
      .map(animation => animation.finished);
    void Promise.allSettled(moving).then(() => current && onGone(key));
    return () => {
      current = false;
    };
  }, [key, leaving, onGone]);
  return ref;
}
