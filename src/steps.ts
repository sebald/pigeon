import { lessMotion } from './motion';
import { clamp, run, share, Spring } from './spring';

/** Going away is quicker than coming, so between the two cards a gap opens, and closes when the next one arrives. */
const AWAY = 220;
const COME = 138;
/** They are slow to get going, and would swing past their goal, but there is a stop: a heavy thing that arrives, not one that creeps in. */
const HEAVY = 0.62;
/** px per second. How hard what lies on the card slides on when it stops, and pushes the lines it runs into. It is about 2 px. */
const HIT = 200;
/** px. What goes under its title fades there, it is not cut off. */
const HEM = 16;
/** Seconds. The next card only sets off when the last one gives way. */
const LATER = 0.025;

type Edge = { at: Spring; wait: number };

/**
 * From one part of a question to the next. Each part is a card of its own. The
 * answered one is pushed up into its line on the pile, with everything on it.
 * The next one was waiting below, comes up after it and takes its place.
 *
 * Every card has two edges, and each of them is either up (0) or down (1), one
 * room apart. The open card is the one with its upper edge up and its lower
 * edge down. No edge ever passes another, so no text can lie on another one.
 *
 * Its weight: slow to get going, fast at the end, and it stops at once. What
 * lies on the card slides on a little, and the lines it runs into give way.
 */
export function createSteps() {
  /** From top to bottom: upper and lower edge of the first card, of the second one, and so on. The last two: "That's all". */
  let edges: Edge[] = [];
  const load = new Spring(0, 1400);
  let root: HTMLElement | null = null;
  let open = -1;
  let forward = true;
  let room = 0;
  let heads: number[] = [];

  const all = (name: string) => [
    ...root!.querySelectorAll<HTMLElement>(`[${name}]`),
  ];

  function read() {
    room = Math.max(
      ...all('data-panel').map(
        panel => (panel.firstElementChild as HTMLElement).offsetHeight,
      ),
    );
    heads = all('data-head').map(head => head.offsetHeight);
    // Where the open one will be when it has arrived, to scroll there: focus.ts
    const goal = root!.querySelector<HTMLElement>('[data-goal]')!;
    Object.assign(goal.style, {
      top: `${topOf(open)}px`,
      height: `${heads[open] ?? 0}px`,
    });
  }
  const topOf = (part: number) =>
    heads.slice(0, part).reduce((sum, height) => sum + height, 0);
  /** Where an edge belongs. Edge 2 * i is the upper one of part i. */
  const goalOf = (edge: number) => (edge > 2 * open ? 1 : 0);

  function draw() {
    const cards = all('data-card');
    all('data-head').forEach((head, i) => {
      const hit = forward ? i <= open : i >= open;
      head.style.transform = hit && load.x ? `translateY(${load.x}px)` : '';
    });
    all('data-panel').forEach((panel, i) => {
      const upper = edges[2 * i]!.at.x;
      const lower = edges[2 * i + 1]!.at.x;
      const size = lower - upper;
      const whole = size === 1;
      const hem = Math.min(HEM, (1 - lower) * room);
      // The gap to the card above. All rooms and gaps together are always one room.
      (panel.closest<HTMLElement>('[data-part]') ?? panel).style.marginTop =
        `${(upper - (edges[2 * i - 1]?.at.x ?? 0)) * room}px`;
      Object.assign(panel.style, {
        height: `${size * room}px`,
        // The open one can have the focus before it is on its way: the next key may come at once.
        visibility: size > 0 || i === open ? '' : 'hidden',
        overflow: whole ? '' : 'clip',
        maskImage:
          hem > 0 ? `linear-gradient(transparent, black ${hem}px)` : '',
      });
      // What is on the card moves with the edge that moves.
      const off = (lower - 1) * room + (i === open ? load.x : 0);
      Object.assign((panel.firstElementChild as HTMLElement).style, {
        transform: size > 0 && off ? `translateY(${off}px)` : '',
        opacity: whole ? '' : String(clamp(size * 2)),
      });
      const card = cards[i];
      if (!card) return;
      Object.assign(card.style, {
        transform: `translateY(${topOf(i) + upper * room}px)`,
        height: `${heads[i]! + size * room}px`,
        opacity: String(clamp(size * 6)),
      });
    });
  }

  const step = (seconds: number): boolean => {
    if (!root?.isConnected) return false;
    let moves = false;
    // Forward the next card arrives with its upper edge, back with its lower one.
    const arrives = edges[2 * open + (forward ? 0 : 1)];
    for (const edge of edges) {
      edge.wait -= seconds;
      if (edge.wait > 0) moves = true;
      else if (edge.at.step(seconds)) {
        if ((edge.at.x - edge.at.to) * (edge.at.to - 0.5) >= 0) {
          if (edge === arrives) load.v = clamp(edge.at.v * room, -HIT, HIT);
          edge.at.jump(edge.at.to);
        } else moves = true;
      }
    }
    // Who comes behind waits for who is in front.
    const order = forward ? edges : [...edges].reverse();
    order.forEach(({ at }, i) => {
      const front = order[i - 1]?.at;
      if (!front || (forward ? at.x >= front.x : at.x <= front.x)) return;
      at.x = front.x;
      at.v = front.v;
      moves = true;
    });
    moves = load.step(seconds) || moves;
    draw();
    return moves;
  };

  return {
    /** After every change, before it is painted. */
    show(next: HTMLElement, part: number) {
      const first = next !== root;
      root = next;
      if (!first && part === open) return;
      const last = open;
      forward = part > open;
      open = part;
      read();
      if (first)
        edges = all('data-panel').flatMap(() =>
          [0, 0].map(() => ({ at: share(0, COME, HEAVY), wait: 0 })),
        );
      // The edge of the last card that closes it.
      const leads = 2 * last + (forward ? 1 : 0);
      edges.forEach((edge, i) => {
        const goal = goalOf(i);
        if (first || lessMotion()) {
          edge.at.jump(goal);
          edge.wait = 0;
        } else if (edge.at.to !== goal) {
          edge.at.to = goal;
          edge.at.pull = i === leads ? AWAY : COME;
          edge.wait = i === leads || edge.at.v !== 0 ? 0 : LATER;
        }
      });
      draw();
      run(step);
    },
    /** The window got narrower, for example. */
    measure() {
      if (!root) return;
      read();
      draw();
    },
  };
}
