import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/**
 * An answer without its key is only as wide as its words, and with something written
 * it says "+ note". Both happen while one types, so nothing else may move for it:
 * every button keeps its whole place, and is drawn smaller or larger in it. So no row
 * breaks at another word, the pictures and the note field stay, and only the buttons
 * of one line make room for each other. Where that isn't enough, a sign on the corner
 * says it. When and how: app.css, .keyed
 */
export function useKeyRoom(caps: string[], noted = false) {
  const place = useRef<HTMLDivElement>(null);
  const key = caps.join();
  useLayoutEffect(() => {
    const mine = place.current!;
    const row = mine.closest<HTMLElement>('[data-answers]');
    const measure = () => (row ? closeUp(row) : alone(mine));
    // At once: with the click that gives it another key, the next event already looks where it is.
    measure();
    // Both are always the same size, with the key and without it.
    const observer = new ResizeObserver(measure);
    observer.observe(mine);
    observer.observe(row ?? mine.parentElement!);
    // Whatever changes beside them, the title in between gets another size.
    for (const part of mine
      .closest('[data-full-bar]')
      ?.querySelectorAll('[data-full-title], [data-full-answers]') ?? [])
      observer.observe(part);
    return () => observer.disconnect();
  }, [key, noted]);
  return place;
}

type Room = {
  /** What it gives away with its key. */ key: number;
  /** The part of it that it keeps once something is written. */ kept: number;
  /** What "+ note" needs. */ note: number;
  /** It is on several lines, if only because of its key. Its words would break somewhere else if it got narrower, so it stays as it is. */ wraps: boolean;
  /** What ⌘ ↵ needs more than ↵. */ wider: number;
};
/** When there is room for "+ note": also with all the keys, only without them, while one types, or never. */
type Fits = 'always' | 'typing' | 'never';

const px = parseFloat;

/** The lines of the words in it, as one sees them. A key isn't one of its words. */
function linesOf(element: Element): DOMRect[] {
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const lines: DOMRect[] = [];
  while (texts.nextNode()) {
    if (texts.currentNode.parentElement!.closest('kbd, .sr-only')) continue;
    range.selectNodeContents(texts.currentNode);
    lines.push(...range.getClientRects());
  }
  return lines;
}

function roomOf(place: HTMLElement): Room {
  const button = place.querySelector('button')!;
  // With the room at its left. From there it has its fractions, and isn't smaller while the button is pressed.
  const widthOf = (one: Element | null) => {
    if (!one) return 0;
    const { display, width, marginLeft } = getComputedStyle(one);
    return display === 'none' ? 0 : px(width) + px(marginLeft);
  };
  const lines = linesOf(button);
  const key = button.querySelector('kbd');
  const { top = 0, height = 0 } = key?.getBoundingClientRect() ?? {};
  const wraps =
    new Set(lines.map(({ top }) => Math.round(top))).size > 1 ||
    top + height / 2 > Math.max(...lines.map(({ bottom }) => bottom));
  const wider = place.dataset.wider
    ? px(getComputedStyle(place).getPropertyValue('--wider')) *
      px(getComputedStyle(document.documentElement).fontSize)
    : 0;
  // What ⌘ ↵ needs more was never part of the place. A key that gave that away too would be less than nothing, and WebKit makes the place wider then.
  const room =
    wraps || place.dataset.works === 'always'
      ? 0
      : Math.max(0, widthOf(key) - wider);
  return {
    key: room,
    kept: place.dataset.works ? room : 0,
    note: widthOf(button.querySelector('.plus-note')),
    wraps,
    wider,
  };
}

function give(place: HTMLElement, { key, note }: Room, fits: Fits) {
  place.style.setProperty('--room', `${key}px`);
  place.style.setProperty('--note', `${note}px`);
  place.dataset.fits = fits;
}

/** How far the words beside it reach, if it stands at their right. Their lines, not the boxes around them. */
const endOf = (words: HTMLElement) =>
  words.offsetLeft +
  Math.max(...linesOf(words).map(({ right }) => right)) -
  words.getBoundingClientRect().left;

/** `left`: what there is besides the places as they are, with all their keys. */
function fitsIn(left: number, rooms: Room[]): Fits {
  if (rooms.some(({ wraps }) => wraps)) return 'never';
  const sum = (of: (room: Room) => number) =>
    rooms.reduce((all, room) => all + of(room), 0);
  const need = sum(({ note, wider }) => note + wider);
  return need <= left
    ? 'always'
    : need - sum(({ key, kept }) => key - kept) <= left
      ? 'typing'
      : 'never';
}

/** The least between a button and the words beside it. */
const GAP = 12;

/** Below a picture or a text, or the only button of its line. */
function alone(place: HTMLElement) {
  const bar = place.closest<HTMLElement>('[data-full-bar]');
  if (bar) return inFull(bar, place);
  const room = roomOf(place);
  const around = place.parentElement!;
  const beside = place.previousElementSibling;
  if (place.classList.contains('keyed-right')) {
    return give(
      place,
      room,
      beside instanceof HTMLElement
        ? fitsIn(place.offsetLeft - endOf(beside) - GAP, [room])
        : 'always',
    );
  }
  const start = place.offsetParent === around ? 0 : around.offsetLeft;
  const end =
    start + around.clientWidth - px(getComputedStyle(around).paddingRight);
  give(place, room, fitsIn(end - place.offsetLeft - place.offsetWidth, [room]));
}

/** The first of every line, if these stand side by side as long as there is room. */
function starts(widths: number[], gap: number, room: number): string {
  let end = NaN;
  return widths
    .map(width => {
      const goesOn = end + gap + width <= room;
      end = goesOn ? end + gap + width : width;
      return goesOn ? '' : '|';
    })
    .join('-');
}

const widthOf = (element: Element) => px(getComputedStyle(element).width) || 0;

/**
 * Nobody types in full size, so there "+ note" is part of the layout. But only if
 * everything stays in its line with it, or the picture would move. That is calculated:
 * tried on, the picture could be measured in between.
 */
function inFull(bar: HTMLElement, place: HTMLElement) {
  const answers = place.closest<HTMLElement>('[data-full-answers]');
  const box = getComputedStyle(answers ? bar : place.parentElement!);
  const room = px(box.width) - px(box.paddingLeft) - px(box.paddingRight);
  const rooms = new Map(
    (answers
      ? [...answers.querySelectorAll<HTMLElement>('.keyed')]
      : [place]
    ).map(one => [one, roomOf(one)]),
  );
  const items = !answers
    ? [place]
    : [...answers.children].flatMap(one =>
        getComputedStyle(one).display === 'contents'
          ? [...one.children]
          : [one],
      );
  // The title takes what is left, so it needs nothing.
  const groups = answers
    ? [...bar.querySelectorAll(':scope > [role=group]')]
        .map(widthOf)
        .filter(Boolean)
    : [];

  const widths = (more: boolean) =>
    items
      .map(item => {
        // Several in one item lie on top of each other, see FullSizeAnswers.
        const inside = [...rooms]
          .filter(([one]) => item.contains(one))
          .map(([one, { note }]) => {
            const has =
              one.dataset.noted && one.dataset.fits !== 'never' ? note : 0;
            return widthOf(one) - has + (more ? note : 0);
          });
        return inside.length ? Math.max(...inside) : widthOf(item);
      })
      .filter(Boolean);
  const lines = (more: boolean) => {
    // When in doubt there is no room.
    const [all, end] = [widths(more), more ? room - 0.5 : room + 0.5];
    const gap = answers ? px(getComputedStyle(answers).columnGap) : 0;
    const sum = all.reduce((sum, width) => sum + gap + width, -gap);
    return `${starts(all, gap, end)} ${starts([...groups, Math.min(sum, room)], px(box.columnGap) || 0, end)}`;
  };
  const fits =
    widths(true).every(width => width < room - 0.5) &&
    lines(true) === lines(false)
      ? 'always'
      : 'never';
  for (const [one, its] of rooms) give(one, its, fits);
}

/** What those before it in its line give away, it moves to the left, and to the right what they need. */
function closeUp(row: HTMLElement) {
  const lines = new Map<number, HTMLElement[]>();
  for (const place of row.querySelectorAll<HTMLElement>('.keyed'))
    lines.set(place.offsetTop, [...(lines.get(place.offsetTop) ?? []), place]);
  for (const line of lines.values()) {
    const [first, last] = [line[0]!, line.at(-1)!];
    const rooms = line.map(roomOf);
    const fits = fitsIn(
      row.clientWidth - (last.offsetLeft + last.offsetWidth - first.offsetLeft),
      rooms,
    );
    const before = { key: 0, kept: 0, note: 0, wider: 0 };
    line.forEach((place, i) => {
      place.style.setProperty('--way', `${-before.key}px`);
      place.style.setProperty('--way-kept', `${before.kept}px`);
      place.style.setProperty('--way-note', `${before.note}px`);
      place.style.setProperty('--way-wider', `${before.wider}px`);
      const room = rooms[i]!;
      give(place, room, fits);
      for (const what of ['key', 'kept', 'note', 'wider'] as const)
        before[what] += room[what];
    });
  }
}

/** The same for answers that are rows: "+ note" stands behind their words, if the last line of them has room for it. */
export function useRowRoom(noted: boolean) {
  const list = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const rows = [
      ...list.current!.querySelectorAll<HTMLElement>('[data-words]'),
    ];
    const measure = () => {
      for (const words of rows) {
        const plus = words.querySelector<HTMLElement>('.plus-note');
        if (!plus) continue;
        const end = linesOf(words).at(-1)?.right ?? 0;
        words
          .closest('button')!
          .toggleAttribute(
            'data-short',
            end + plus.offsetWidth > words.getBoundingClientRect().right,
          );
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const words of rows) observer.observe(words);
    return () => observer.disconnect();
  }, [noted]);
  return list;
}

/** What waits until the pointer is up. */
const waiting = new Set<() => void>();
let down = false;

/**
 * The option with the focus shows the key of Cmd + Return, and needs another room with
 * it. A click gives it the focus when the button goes down, so that waits for the end
 * of the click: otherwise the answer could get away from under the pointer.
 */
export function useFocused() {
  const [focused, setFocused] = useState<string | null>(null);
  const latest = useRef(focused);
  const apply = useCallback(() => setFocused(latest.current), []);
  useLayoutEffect(() => () => void waiting.delete(apply), [apply]);
  const follow = useCallback(
    (option: string | null) => {
      latest.current = option;
      if (down) waiting.add(apply);
      else apply();
    },
    [apply],
  );
  return [focused, follow] as const;
}

/**
 * A click takes the focus out of the note field when the button goes down. If the
 * answers grew right then, another one could be under the pointer when it comes up.
 * So nothing moves while it is down, also not for "+ note".
 *
 * Not every press ends with a pointerup: WebKit says nothing after a drag, and it can
 * get lost outside the window. So whatever shows that it is over ends it, and a key
 * always does, before it is answered: what one sees has to be what is sent.
 */
export function stayWhilePressed(signal: AbortSignal) {
  const root = document.documentElement;
  const options = { capture: true, signal };
  const held = new Map<HTMLElement, Set<string>>();
  const go = () => {
    root.removeAttribute('data-still-typing');
    // From here they glide on to where they belong by now.
    for (const [place, names] of held)
      for (const name of names) place.style.removeProperty(name);
    held.clear();
  };
  const up = () => {
    go();
    down = false;
    for (const apply of waiting) apply();
    waiting.clear();
  };
  const over = () => down && up();
  window.addEventListener(
    'pointerdown',
    () => {
      up();
      down = true;
      // They get the value they have right now. Only pausing the glide isn't enough: as soon as the button changes its colour, WebKit draws it as if the glide were over.
      for (const animation of document.getAnimations()) {
        if (!(
          animation instanceof CSSTransition &&
          ['--typing', '--noted'].includes(animation.transitionProperty)
        ))
          continue;
        const place = (animation.effect as KeyframeEffect)
          .target as HTMLElement;
        held.set(
          place,
          (held.get(place) ?? new Set()).add(animation.transitionProperty),
        );
      }
      const now = [...held].flatMap(([place, names]) =>
        [...names].map(
          name =>
            [
              place,
              name,
              getComputedStyle(place).getPropertyValue(name),
            ] as const,
        ),
      );
      for (const [place, name, value] of now)
        place.style.setProperty(name, value);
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
  window.addEventListener('pointerup', () => setTimeout(up), options);
  for (const lost of ['pointercancel', 'contextmenu', 'dragstart', 'keydown'])
    window.addEventListener(lost, over, options);
  window.addEventListener(
    'pointermove',
    ({ buttons }) => buttons === 0 && over(),
    options,
  );
  document.addEventListener('visibilitychange', over, options);
  window.addEventListener('blur', up, { signal });
  signal.addEventListener('abort', up);
}
