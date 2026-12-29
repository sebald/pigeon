import { useLayoutEffect, useRef } from 'react';

/**
 * An answer without its key is only as wide as its words. That happens while one
 * types, so nothing else may move for it: every button keeps its whole place, and
 * is drawn smaller in it. So no row breaks at another word, the pictures and the
 * note field stay, and only the buttons of one line close up. When and how: app.css, .keyed
 */
export function useKeyRoom(caps: string[]) {
  const place = useRef<HTMLDivElement>(null);
  const key = caps.join();
  useLayoutEffect(() => {
    const mine = place.current!;
    const row = mine.closest<HTMLElement>('[data-answers]');
    const measure = () =>
      row
        ? closeUp([...row.querySelectorAll<HTMLElement>('.keyed')])
        : give(mine);
    // At once: with the click that gives it another key, the next event already looks where it is.
    measure();
    // Both are always the same size, with the key and without it.
    const observer = new ResizeObserver(measure);
    observer.observe(mine);
    if (row) observer.observe(row);
    return () => observer.disconnect();
  }, [key]);
  return place;
}

/** How much smaller it gets. Without its key it has the same room on both sides. */
function give(place: HTMLElement): number {
  const key = place.querySelector('kbd');
  let room = 0;
  if (key) {
    // Its width from there too: with its fractions, and not smaller while the button is pressed.
    const [button, words, cap] = [
      place.firstElementChild!,
      key.parentElement!,
      key,
    ].map(element => getComputedStyle(element)) as [
      CSSStyleDeclaration,
      CSSStyleDeclaration,
      CSSStyleDeclaration,
    ];
    const px = parseFloat;
    room =
      px(cap.width) +
      px(words.columnGap) +
      px(words.marginLeft) +
      px(words.marginRight) +
      px(button.paddingRight) -
      px(button.paddingLeft);
  }
  place.style.setProperty('--room', `${room}px`);
  return room;
}

/** What those before it in its line give away, it moves to the left. */
function closeUp(places: HTMLElement[]) {
  let [line, way] = [NaN, 0];
  for (const place of places) {
    if (place.offsetTop !== line) [line, way] = [place.offsetTop, 0];
    place.style.setProperty('--way', `${-way}px`);
    way += give(place);
  }
}

/**
 * A click takes the focus out of the note field when the button goes down. If the
 * answers grew right then, another one could be under the pointer when it comes up.
 * So nothing moves while it is down.
 */
export function stayWhilePressed(signal: AbortSignal) {
  const root = document.documentElement;
  const options = { capture: true, signal };
  let held: Animation[] = [];
  const go = () => {
    root.removeAttribute('data-still-typing');
    // One that goes the other way by now is over.
    for (const animation of held)
      if (animation.playState === 'paused') animation.play();
    held = [];
  };
  window.addEventListener(
    'pointerdown',
    () => {
      go();
      held = document
        .getAnimations()
        .filter(
          animation =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === '--typing',
        );
      for (const animation of held) {
        const now = animation.currentTime;
        animation.pause();
        // Pausing alone would still show one frame more, and that can be 10 px.
        animation.currentTime = now;
      }
      root.toggleAttribute(
        'data-still-typing',
        document.querySelector('[data-note]:focus-within') !== null,
      );
    },
    options,
  );
  // Before the answer goes out, so the next question starts with its keys.
  window.addEventListener('click', go, options);
  // Let go somewhere else there is no click. If there is one, it comes first.
  window.addEventListener('pointerup', () => setTimeout(go), options);
  for (const lost of ['pointercancel', 'contextmenu'])
    window.addEventListener(lost, go, options);
  window.addEventListener('blur', go, { signal });
  signal.addEventListener('abort', go);
}
