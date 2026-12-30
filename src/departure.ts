import { lessMotion, time } from './motion';
import { clamp, run, seenFor, share } from './spring';
import type { AnswerInput } from './types.gen';

/**
 * The question is like a big key. An answer presses it in, one sees what was
 * chosen, and when it is let go it comes up as the next one. That is also when
 * the toast is thrown, see toast-stack.ts. Taking an answer back lifts it.
 *
 * What is pressed in is only a copy: the next question is already there below
 * it and has the keyboard, so nothing in here can hold up the app.
 */
export type Stage = {
  /** Before the answer goes out. Call the result once the next question is shown. */
  away(input: AnswerInput): () => void;
  /** After a question came back. */
  back(): void;
  /** Right after an answer, while the next question can't be seen yet. A second answer would be blind. */
  covered(): boolean;
};

type Copy = { card: HTMLElement; content: HTMLElement; show(): void };

/** They would be found instead of the real ones. */
const NAMES = [
  'id',
  'data-page',
  'data-footer',
  'data-note',
  'data-field',
  'data-only',
  'data-stop',
  'data-shot',
  'data-part-now',
  'data-send',
  'data-confirm',
];

const make = (className: string) =>
  Object.assign(document.createElement('div'), { className });
const childrenOf = (element: HTMLElement) =>
  [...element.children] as HTMLElement[];

/** The question as it looks right now, without the part outside of the window. */
function copyQuestion(main: HTMLElement): Copy {
  const { left, top, bottom, width, height } = main.getBoundingClientRect();
  const from = Math.max(0, top);
  const [card, content] = [make('card'), make('card-content')];
  card.append(content);
  card.inert = true;
  card.setAttribute('aria-hidden', 'true');
  content.append(...childrenOf(main).map(child => child.cloneNode(true)));
  Object.assign(card.style, {
    left: `${left}px`,
    top: `${from}px`,
    width: `${width}px`,
    height: `${Math.min(innerHeight, bottom) - from}px`,
  });
  Object.assign(content.style, {
    width: `${width}px`,
    height: `${height}px`,
    top: `${top - from}px`,
  });

  // Its answers don't grow any more when the note field is left.
  const places = content.querySelectorAll<HTMLElement>('.keyed');
  main
    .querySelectorAll('.keyed')
    .forEach((place, i) =>
      places[i]!.style.setProperty(
        '--typing',
        getComputedStyle(place).getPropertyValue('--typing'),
      ),
    );
  // Neither do the other buttons.
  const rooms = content.querySelectorAll<HTMLElement>('.key-room');
  main.querySelectorAll('.key-room').forEach((room, i) => {
    const { width, opacity, visibility } = getComputedStyle(room);
    if (!room.closest('.keyed'))
      Object.assign(rooms[i]!.style, {
        width,
        opacity,
        visibility,
        transition: 'none',
      });
  });

  const written = main.querySelector('textarea')?.value;
  const field = content.querySelector('textarea');
  if (field && written) field.value = written;
  const scrolled = main.querySelector('[data-page]')?.scrollTop ?? 0;
  const scroller = content.querySelector('[data-page]');
  return {
    card,
    content,
    show() {
      for (const name of NAMES)
        for (const element of content.querySelectorAll(`[${name}]`))
          element.removeAttribute(name);
      document.body.append(card);
      if (scroller) scroller.scrollTop = scrolled;
    },
  };
}

function mark({ content }: Copy, { option, options, parts }: AnswerInput) {
  const chosen = new Set([option, ...(options ?? [])]);
  const all = [...content.querySelectorAll<HTMLElement>('[data-option]')];
  for (const element of all)
    element.dataset.mark = chosen.has(element.dataset.option!)
      ? 'chosen'
      : 'quiet';
  if (all.some(element => element.dataset.mark === 'chosen')) return;
  for (const element of all) delete element.dataset.mark;
  for (const element of content.querySelectorAll<HTMLElement>(
    parts.length > 0 ? '[data-part] h2 > button' : '[data-field]',
  )) {
    element.dataset.mark = 'chosen';
  }
}

/** `depth` 1 is all the way down, below 0 it is lifted, 0 leaves nothing behind. Small on purpose: this happens with every answer. */
function push(page: HTMLElement, depth: number) {
  const { left, top, bottom, width } = page.getBoundingClientRect();
  const middle = {
    x: left + width / 2,
    y: (Math.max(0, top) + Math.min(innerHeight, bottom)) / 2,
  };
  for (const child of childrenOf(page)) {
    Object.assign(child.style, {
      transformOrigin: depth
        ? `${middle.x - left - child.offsetLeft}px ${middle.y - top - child.offsetTop}px`
        : '',
      transform: depth
        ? `translateY(${depth * 2}px) scale(${1 - depth * 0.014})`
        : '',
      opacity: depth ? String(1 - clamp(Math.abs(depth)) * 0.14) : '',
    });
  }
}

export function createStage(): Stage {
  const depth = share(0);
  /** What moves right now: the copy, or the real page. */
  let page: HTMLElement | null = null;
  let copy: Copy | null = null;

  const move = (seconds: number): boolean => {
    const moves = depth.step(seconds);
    if (page) push(page, depth.x);
    return moves;
  };

  function drop() {
    copy?.card.remove();
    copy = null;
  }

  /** It comes up again, as what is there now. */
  function letGo() {
    drop();
    page = document.querySelector('main');
    Object.assign(depth, { pull: 1700, soft: 0.6, to: 0 });
    if (page) push(page, depth.x);
    run(move);
  }

  return {
    covered: () => copy !== null,

    away(input) {
      drop();
      const main = document.querySelector('main');
      if (!main) return () => {};
      const mine = (copy = copyQuestion(main));
      push(main, 0);
      mark(mine, input);
      mine.show();
      const calm = lessMotion();
      if (!calm) {
        page = mine.content;
        Object.assign(depth, { pull: 6000, soft: 1, to: 1 });
        run(move);
      }
      return async () => {
        await seenFor(time(calm ? '--time-mark-calm' : '--time-mark'));
        if (copy !== mine) return;
        if (!calm) return letGo();
        copy = null;
        await mine.card.animate(
          { opacity: [1, 0] },
          { duration: time('--time-fade'), fill: 'forwards' },
        ).finished;
        mine.card.remove();
      };
    },

    back() {
      drop();
      if (lessMotion()) return;
      depth.x = -0.8;
      letGo();
    },
  };
}
