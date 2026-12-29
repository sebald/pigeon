import { useEffect, useRef } from 'react';

import { LONG_ENOUGH_MS } from './looked';
import type { Pigeon } from './pigeon';
import { inFront, type State } from './state';

/** Two movements of the wheel with less between them are one, also when it only runs out. */
const WHEEL_MS = 200;
/** They move through the question or scroll it. What other keys do is in the state, see isDeed there. */
const MOVES = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
];

const inQuestion = (target: EventTarget | null) =>
  target === document.body ||
  (target instanceof Element &&
    target.closest('main, [role=dialog], [role=alertdialog]') !== null);

const touched = (pigeon: Pigeon) =>
  pigeon.dispatch({ type: 'touched', now: Date.now() });

/** Called by useKeys before the key does anything, and not for the rest of a sentence. */
export function touchedByKey(
  pigeon: Pigeon,
  { key, repeat, metaKey, ctrlKey, altKey, target }: KeyboardEvent,
) {
  if (
    !repeat &&
    !metaKey &&
    !ctrlKey &&
    !altKey &&
    MOVES.includes(key) &&
    inQuestion(target)
  )
    touched(pigeon);
}

/** Notices what the user looks at, see looked.ts. The time only counts while Pigeon is in front. */
export function useLooking(pigeon: Pigeon, state: State) {
  const { looking } = state;
  const front = inFront(state);
  const left = useRef(LONG_ENOUGH_MS);

  useEffect(() => {
    left.current = LONG_ENOUGH_MS;
  }, [looking?.number, looking?.revision]);

  const counts = looking !== null && !looking.long && front;
  useEffect(() => {
    if (!counts) return;
    let timer = 0;
    let since = 0;
    function pause() {
      if (timer === 0) return;
      clearTimeout(timer);
      timer = 0;
      left.current -= performance.now() - since;
    }
    function go() {
      pause();
      if (!document.hasFocus() || document.hidden) return;
      since = performance.now();
      timer = window.setTimeout(
        () => pigeon.dispatch({ type: 'seen' }),
        left.current,
      );
    }
    go();
    const stop = new AbortController();
    window.addEventListener('focus', go, { signal: stop.signal });
    window.addEventListener('blur', pause, { signal: stop.signal });
    document.addEventListener('visibilitychange', go, { signal: stop.signal });
    return () => {
      stop.abort();
      pause();
    };
  }, [pigeon, counts, looking?.number, looking?.revision]);

  useEffect(() => {
    let last = -Infinity;
    let began = '';
    function onWheel({ timeStamp, deltaX, deltaY, target }: WheelEvent) {
      const { looking } = pigeon.get();
      const on = `${looking?.number} ${looking?.revision}`;
      if (timeStamp - last > WHEEL_MS) began = on;
      last = timeStamp;
      // Sideways it moves the list.
      if (
        began === on &&
        Math.abs(deltaY) > Math.abs(deltaX) &&
        inQuestion(target)
      )
        touched(pigeon);
    }
    const stop = new AbortController();
    const options = { capture: true, passive: true, signal: stop.signal };
    window.addEventListener('wheel', onWheel, options);
    // Not the pointer: a screen reader presses without one.
    window.addEventListener(
      'click',
      ({ target }) => inQuestion(target) && touched(pigeon),
      options,
    );
    return () => stop.abort();
  }, [pigeon]);
}
